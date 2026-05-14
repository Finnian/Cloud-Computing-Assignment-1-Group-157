from queries import *
import jwt
import datetime
from flask import Flask, request, jsonify
import boto3
from dotenv import load_dotenv
import os


app = Flask(__name__)

SECRET_KEY = "DGJRefDPAasuKPrIewf42lh8tTB+bH8f/31KaFYG"
s3_bucket_name = 'ass-2-images'

dynamodb = boto3.resource('dynamodb', 
    region_name='us-east-1',
)
user_table = dynamodb.Table('login')
song_table = dynamodb.Table('music')
print(user_table.table_status)
print(song_table.table_status)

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
    email = data.get('email', '')
    password = data.get('password', '')

    try:
        result = login_query(email, password, user_table)
    except Exception as e:
        return jsonify({'message': 'An error occurred while logging in'}), 500

    if result[0] is True:
        token = make_token(result[1], result[2])
        return jsonify({'token': token, 'user_name': result[2], 'email': result[1]})

    return jsonify({'message': result[1]}), 500

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.json
    print(data)
    username = data.get('user_name', '')
    email = data.get('email', '')
    password = data.get('password', '')

    try:
        result = add_user(username, email, password, user_table)
    except Exception as e:
        return jsonify({'message': 'An error occurred while registering'}), 500

    if result is True:
        return jsonify({'message': 'Registered successfully'}), 201

    return jsonify({'message': result}), 500

@app.route('/api/music/search', methods=['POST'])
def search():
    data = request.json
    
    try:
        results = search_query(data, song_table)
    except Exception as e:
        return jsonify({'message': 'An error occurred while searching'}), 500

    if not results:
        return jsonify({'songs': []})
    # Resolve S3 image URLs if present
    s3_client = boto3.client('s3', 
        region_name='us-east-1',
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
            except Exception as e:
                song['image_url'] = None
                print(f"Error generating presigned URL for key '{key}': {e}")

    return jsonify({'songs': results})

@app.route('/api/music/subscriptions', methods=['GET'])
def get_subscriptions():
    print("Received request for subscriptions")
    print(f"Request JSON: {request}")
    email = request.json.get('email', '')
    print(f"Received request for subscriptions with email: {email}")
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
                    Params={'Bucket': s3_bucket_name, 'Key': key},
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
    try:
        subscriptions = user_table.query(KeyConditionExpression=Key('email').eq(email)).get('Items', [])[0].get('subscriptions', [])
        if song not in subscriptions:
            subscriptions.append(song)
        else:
            return jsonify({'message': 'Already subscribed'}), 400
        user_table.update_item(
            Key={'email': email},
            UpdateExpression='SET subscriptions = :subs',
            ExpressionAttributeValues={
                ':subs': subscriptions
            }
        )
    except Exception as e:
        print(f"Error occurred while subscribing: {e}")
        return jsonify({'message': 'An error occurred while subscribing'}), 500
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