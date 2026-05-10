
from boto3.dynamodb.conditions import Key, Attr


def login_query(username, password, user_table):
    if username.count('@') == 1:
        response = user_table.query(KeyConditionExpression=Key('email').eq(username))
    else:
        response = user_table.query(IndexName='username-index', KeyConditionExpression=Key('user_name').eq(username))
    if response['Items'] and response['Items'][0]['password'] == password:
        return True, response['Items'][0]['email'], response['Items'][0]['user_name']
    elif (response['Count'] == 0):
        return 'Username not found'
    else:
        return 'Incorrect Password'

def search_query(title, album, artist, year, song_table):
    response = {}
    title = title.strip().lower() if title else None
    album = album.strip().lower() if album else None
    artist = artist.strip().lower() if artist else None
    year = int(year) if year else None

    if title:
        if album:
            response = song_table.query(IndexName='ArtistIndex', KeyConditionExpression=Key('title').eq(title) & Key('album').begins_with(album))
        elif year:
            response = song_table.query(KeyConditionExpression=Key('title').eq(title) & Key('year').gte(year))
        elif artist:
            response = song_table.query(IndexName='ArtistIndex', KeyConditionExpression=Key('title').eq(title) & Key('artist').begins_with(artist))
        else:
            response = song_table.query(KeyConditionExpression=Key('title').eq(title))
    elif artist:
        if year:
            response = song_table.query(IndexName='ArtistIndex', KeyConditionExpression=Key('artist').eq(artist) & Key('year').gte(year))
        elif album:
            response = song_table.query(IndexName='ArtistIndex', KeyConditionExpression=Key('artist').eq(artist) & Key('album').begins_with(album))
        else:
            response = song_table.query(IndexName='ArtistIndex', KeyConditionExpression=Key('artist').eq(artist))
    elif year:
        response = song_table.query(KeyConditionExpression=Key('year').gte(year))
    elif album:
        response = song_table.query(KeyConditionExpression=Key('album').begins_with(album))
    else:
        return 'Please provide at least one search parameter'

    if response != {}:
        return response['Items']
    else:
        return False


def update_user(username, password, category, new_data, user_table):
    response = {}
    if username.count('@') == 1:
        response = user_table.query(KeyConditionExpression=Key('email').eq(username))
    else:
        response = user_table.query(IndexName='username-index', KeyConditionExpression=Key('user_name').eq(username))
        if response['Count'] > 0:
            username = response['Items'][0]['email']
    if response == {} or response['Count'] == 0:
        return 'Username not found'
    elif response['Items'][0]['password'] != password:
        return 'Incorrect Password'
    else:
        if category == 'email':
            user_table.delete_item(Key={'email': username})
            user_table.put_item(Item={'email': new_data, 'user_name': response['Items'][0]['user_name'], 'password': response['Items'][0]['password']})
        elif category == 'password':
            user_table.update_item(Key={'email': username}, UpdateExpression='SET password = :val1', ExpressionAttributeValues={':val1': new_data})
        elif category == 'username':
            user_table.update_item(Key={'email': username}, UpdateExpression='SET user_name = :val1', ExpressionAttributeValues={':val1': new_data})
        return True
    
    
def delete_user(username, password, user_table):
    response = {}
    if username.count('@') == 1:
        response = user_table.query(KeyConditionExpression=Key('email').eq(username))
    else:
        response = user_table.query(IndexName='username-index', KeyConditionExpression=Key('user_name').eq(username))
        if response['Count'] > 0:
            username = response['Items'][0]['email']
    if response == {} or response['Count'] == 0:
        return 'Username not found'
    elif response['Items'][0]['password'] != password:
        return 'Incorrect Password'
    else:
        user_table.delete_item(Key={'email': username})
        return True
    
def add_user(username, email, password, user_table):
    response = user_table.query(IndexName='username-index', KeyConditionExpression=Key('user_name').eq(username))
    if response['Count'] > 0:
        return 'Username already exists'
    response = user_table.query(KeyConditionExpression=Key('email').eq(email))
    if response['Count'] > 0:
        return 'Email already exists'
    user_table.put_item(Item={'user_name': username, 'email': email, 'password': password})
    return True

def user_subscriptions(email, user_table):
    response = user_table.query(KeyConditionExpression=Key('email').eq(email))
    user = response[0]['Items'][0] if response['Count'] > 0 else None
    if user:
        return user['subscriptions']
    else:
        return 'Username not found'

# dynamodb = boto3.resource('dynamodb', endpoint_url='http://localhost:8000', region_name='us-east-1')
# user_table = dynamodb.Table('login')
# song_table = dynamodb.Table('music')

# print('Update Test')
# print(update_user('FAKEACCOUNT', 'password123', 'email', 'test@example.com', user_table))
# print(update_user('WinnieLewis0', '012345', 'email', 'winnie.lewis0@example.com', user_table))
# print(update_user('WinnieLewis0', '012345', 'password', 'newpassword123', user_table))
# print(update_user('WinnieLewis0', 'newpassword123', 'username', 'TheRealWinnieLewis0', user_table))


# print('Delete Test')
# print(delete_user('FAKEACCOUNT', 'password123', user_table))
# print(delete_user('TheRealWinnieLewis0', 'newpassword123', user_table))


# print('Add Test')
# print(add_user('WinnieLewis1', 'winnie.lewis1@example.com', 'password123', user_table))
# print(add_user('TheRealWinnieLewis1', 's3123451@student.rmit.edu.au', 'password123', user_table))
# print(add_user('WinnieLewis0', 's3123450@student.rmit.edu.au', '012345', user_table))
