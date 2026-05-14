
from warnings import filters

from boto3.dynamodb.conditions import Key, Attr


def login_query(email, password, user_table):
    if email.count('@') == 1:
        response = user_table.query(KeyConditionExpression=Key('email').eq(email))
        print(f"Queried for email '{email}', got response: {response}")
    else:
        return False, 'Email must be valid'
    if response['Items'] and response['Items'][0]['password'] == password:
        print(f"Returning successful login for email '{response['Items'][0]['email']}' with user name '{response['Items'][0]['user_name']}'")
        return True, response['Items'][0]['email'], response['Items'][0]['user_name']
    elif (response['Count'] == 0):
        return False, 'Email not found'
    else:
        return False, 'Incorrect Password'

def search_query(data, song_table):
    filters = []
    title  = data.get('title',  None)
    album  = data.get('album',  None)
    artist = data.get('artist', None)
    year   = data.get('year',  None)
    if year:
        year = int(year)
    if title:  title  = title.strip().lower()
    if album:  album  = album.strip().lower()
    if artist: artist = artist.strip().lower()

    # print(f"Searching with title='{title}', album='{album}', artist='{artist}', year='{year}'")

    if title:
        index    = 'TitleIndex'
        key_expr = Key('title_key').eq(title)
        if album:
            index = 'TitleAlbumIndex'
            key_expr &= Key('album_key').begins_with(album)
        elif year:
            key_expr &= Key('year').eq(year)

        if artist: filters.append(Attr('artist_key').contains(artist))
        if year and album: filters.append(Attr('year').eq(year))
    
    elif artist:
        index    = 'ArtistIndex'
        key_expr = Key('artist_key').eq(artist)
        if album:
            key_expr &= Key('album_key').begins_with(album)

        if title: filters.append(Attr('year').eq(year))

    elif year:
        index    = 'YearIndex'
        key_expr = Key('year').eq(year)
        if album:
            key_expr &= Key('album_key').begins_with(album)

    elif album:
        index    = 'AlbumIndex'
        key_expr = Key('album_key').eq(album)

    else:
        return 'Please provide at least one search parameter'

    # --- assemble query ---
    if index == 'TitleIndex':
        query_kwargs = {
            'KeyConditionExpression': key_expr,
        }
    else:
        query_kwargs = {
            'IndexName': index,
            'KeyConditionExpression': key_expr,
        }
    if filters:
        filter_expr = filters[0]
        for f in filters[1:]:
            filter_expr &= f
        query_kwargs['FilterExpression'] = filter_expr
    
    # print(f"Constructed query for index '{query_kwargs.get('IndexName', 'Unknown')}': {query_kwargs}")
    # print(f"Querying index '{index}' with key expression: {query_kwargs.get('KeyConditionExpression')}")
    # print(f"Filter expression: {query_kwargs.get('FilterExpression', 'None')}")

    try:
        response = song_table.query(**query_kwargs)
        # print(response)
        return response['Items'] if response.get('Items') else False
    except Exception as e:
        print(f"Error occurred while querying songs: {e}")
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
    response = user_table.query(KeyConditionExpression=Key('email').eq(email))
    if response['Count'] > 0:
        return False, 'Email already exists'
    user_table.put_item(Item={'user_name': username, 'email': email, 'password': password, 'subscriptions': []})
    return True

def user_subscriptions(email, user_table):
    try:
        response = user_table.query(KeyConditionExpression=Key('email').eq(email))
    except Exception as e:
        print(f"Error occurred while querying user subscriptions: {e}")
        return 'Error occurred while querying subscriptions'
    user = response['Items'][0] if response['Count'] > 0 else None
    if user:
        print(f"Returning subscriptions for email '{email}': {user['subscriptions']}")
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
