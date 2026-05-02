import boto3
from boto3.dynamodb.conditions import Key, Attr

def login_query(username, password, user_table):
    if username.count('@') == 1:
        response = user_table.query(KeyConditionExpression=Key('email').eq(username))
    else:
        response = user_table.query(IndexName='username-index', KeyConditionExpression=Key('user_name').eq(username))
    if response['Items'] and response['Items'][0]['password'] == password:
        return True
    elif (response['Count'] == 0):
        return 'Username not found'
    else:
        return 'Incorrect Password'

def search_query(category, search_term, song_table):
    response = {}
    print(category)
    if category == 'artist':
        response = song_table.query(KeyConditionExpression=Key('artist').eq(search_term))
    elif category == 'title':
        response = song_table.query(IndexName='title-artist-index', KeyConditionExpression=Key('title').eq(search_term))
    print(response)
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
