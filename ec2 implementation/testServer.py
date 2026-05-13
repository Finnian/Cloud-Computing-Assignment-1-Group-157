from queries import *
import jwt
import datetime
from flask import Flask, request, jsonify
import boto3
from dotenv import load_dotenv
import os


app = Flask(__name__)

SECRET_KEY = "DGJRefDPAasuKPrIewf42lh8tTB+bH8f/31KaFYG"
load_dotenv()
aws_access_key_id = os.getenv('AWS_ACCESS_KEY_ID')
aws_secret_access_key = os.getenv('AWS_SECRET_ACCESS_KEY')
aws_session_token = os.getenv('AWS_SESSION_TOKEN')
s3_bucket_name = os.getenv('S3_BUCKET_NAME')

dynamodb = boto3.resource('dynamodb', 
    region_name=os.getenv('AWS_Region'),
    aws_access_key_id=aws_access_key_id,
    aws_secret_access_key=aws_secret_access_key,
    aws_session_token=aws_session_token
)
user_table = dynamodb.Table('login')
song_table = dynamodb.Table('music')

def make_token(email, user_name):
    payload = {
        'email': email,
        'user_name': user_name,
        'exp': datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=24)
    }
    return jwt.encode(payload, SECRET_KEY, algorithm='HS256')

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('email', '')
    password = data.get('password', '')

    result = login_query(username, password, user_table)

    if result is True:
        token = make_token(result[1], result[2])
        return jsonify({'token': token, 'user_name': result[2], 'email': result[1]})

    return jsonify({'message': result}), 401

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.json
    username = data.get('user_name', '')
    email = data.get('email', '')
    password = data.get('password', '')

    result = add_user(username, email, password, user_table)

    if result is True:
        return jsonify({'message': 'Registered successfully'}), 201

    return jsonify({'message': result}), 409

@app.route('/api/music/search', methods=['POST'])
def search():
    data = request.json
    title = data.get('title', '')
    artist = data.get('artist', '')

    # your search_query only supports one category at a time
    # prioritise title, then artist
    if title:
        results = search_query('title', title, song_table)
    elif artist:
        results = search_query('artist', artist, song_table)
    else:
        return jsonify({'message': 'Provide at least a title or artist'}), 400

    if not results:
        return jsonify({'songs': []})
    # Resolve S3 image URLs if present
    s3_client = boto3.client('s3', 
        region_name=os.getenv('AWS_Region'),
        aws_access_key_id=aws_access_key_id,
        aws_secret_access_key=aws_secret_access_key,
        aws_session_token=aws_session_token,
        s3_bucket_name=s3_bucket_name
    )
    for song in results:
        key = song.get('artist_image_key')
        if key:
            try:
                song['image_url'] = s3_client.generate_presigned_url(
                    'get_object',
                    Params={'Bucket': s3_bucket_name, 'Key': key},
                    ExpiresIn=3600
                )
            except Exception:
                song['image_url'] = None

    return jsonify({'songs': results})

@app.route('/api/music/subscriptions', methods=['GET'])
def get_subscriptions():
    email = request.args.get('email', '')
    if not email:
        return jsonify({'message': 'Email required'}), 400


    subscriptions = user_subscriptions(email, user_table)
    if not subscriptions:
        return jsonify({'message': 'User not found'}), 404

    # Resolve image URLs
    s3_client = boto3.client('s3', region_name='us-east-1')
    for song in subscriptions:
        key = song.get('artist_image_key')
        if key:
            try:
                song['image_url'] = s3_client.generate_presigned_url(
                    'get_object',
                    Params={'Bucket': 'your-bucket-name', 'Key': key},
                    ExpiresIn=3600
                )
            except Exception:
                song['image_url'] = None

    return jsonify({'subscriptions': subscriptions})

@app.route('/api/music/subscribe', methods=['POST'])
def subscribe():
    data = request.json
    email = data.get('email', '')
    song = data.get('song', {})

    user_table.update_item(
        Key={'email': email},
        UpdateExpression='SET subscriptions = list_append(if_not_exists(subscriptions, :empty), :song)',
        ExpressionAttributeValues={
            ':song': [song],
            ':empty': []
        }
    )
    return jsonify({'message': 'Subscribed'})

@app.route('/api/music/subscribe', methods=['DELETE'])
def unsubscribe():
    data = request.json
    email = data.get('email', '')
    title = data.get('title', '')
    album = data.get('album', '')
    artist = data.get('artist', '')
    year = data.get('year')

    response = user_table.get_item(Key={'email': email})
    user = response.get('Item', {})
    subs = user.get('subscriptions', [])

    updated = [
        s for s in subs
        if not (s['title'] == title and s['album'] == album
                and s['artist'] == artist and s['year'] == year)
    ]

    user_table.update_item(
        Key={'email': email},
        UpdateExpression='SET subscriptions = :subs',
        ExpressionAttributeValues={':subs': updated}
    )
    return jsonify({'message': 'Removed'})

if __name__ == '__main__':
    app.run(port=5000, debug=True)