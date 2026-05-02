import socket
import threading
import boto3
from queries import *

def handle_request(request):
    data = request.recv(1024).decode('utf-8')
    print(f"Received data: {data}")
    
    if data.startswith('LOGIN'):
        _, username, password = data.split(',')
        result = login_query(username, password, user_table)
        request.sendall(str(result).encode('utf-8'))
    elif data.startswith('SEARCH'):
        _, category, search_term = data.split(',')
        result = search_query(category, search_term, song_table)
        request.sendall(str(result).encode('utf-8'))
    elif data.startswith('UPDATE'):
        _, username, password, category, new_data = data.split(',')
        result = update_user(username, password, category, new_data, user_table)
        request.sendall(str(result).encode('utf-8'))
    elif data.startswith('DELETE'):
        _, username, password = data.split(',')
        result = delete_user(username, password, user_table)
        request.sendall(str(result).encode('utf-8'))
    elif data.startswith('ADD'):
        _, username, email, password = data.split(',')
        result = add_user(username, email, password, user_table)
        request.sendall(str(result).encode('utf-8'))

    if request in clients:
        clients.remove(request)
    request.close()

clients = []

listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
listener.bind(('localhost', 8001))
listener.listen(5)
print("Server is running")

dynamodb = boto3.resource('dynamodb', endpoint_url='http://localhost:8000', region_name='us-east-1')
user_table = dynamodb.Table('login')
song_table = dynamodb.Table('music')
print("Tables opened successfully")

while True:
    client, addr = listener.accept()
    print(f"New client connected: {addr}")
    clients.append(client)
    threading.Thread(target=handle_request, args=(client,)).start()
    