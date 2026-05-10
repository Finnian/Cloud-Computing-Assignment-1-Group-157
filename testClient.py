import socket
import http.client
import json
port = 8001

def send_request(request):
    client_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    client_socket.connect(('localhost', port))
    print(f"Sending request: {request}")
    client_socket.sendall(request.encode('utf-8'))
    response = client_socket.recv(1024).decode('utf-8')
    print(f"Response: {response}")
    client_socket.close()

print('Login Test')
try:
    send_request('LOGIN,FAKEACCOUNT,password123')
except Exception as e:
    print(f"Error occurred: {e} for Incorrect Username")
try:
    send_request('LOGIN,WinnieLewis0,012345')
except Exception as e:
    print(f"Error occurred: {e} for Correct Login")

print('Search Test')
try:
    send_request('SEARCH,artist,BADARTIST')
except Exception as e:
    print(f"Error occurred: {e} for Bad Artist")
try:
    send_request('SEARCH,artist,The Tallest Man on Earth')
except Exception as e:
    print(f"Error occurred: {e} for Good Artist")

try:
    send_request('SEARCH,title,BADTITLE')
except Exception as e:
    print(f"Error occurred: {e} for Bad Title")
try:
    send_request('SEARCH,title,1904')
except Exception as e:
    print(f"Error occurred: {e} for Good Title")

print('Update Test')
try:
    send_request('UPDATE,FAKEACCOUNT,password123,email,test@example.com')
except Exception as e:
    print(f"Error occurred: {e} for Fake Account")
try:
    send_request('UPDATE,WinnieLewis0,012345,email,winnie.lewis0@example.com')
except Exception as e:
    print(f"Error occurred: {e} for Correct Update")

print('Delete Test')
try:
    send_request('DELETE,FAKEACCOUNT,password123')
except Exception as e:
    print(f"Error occurred: {e} for Fake Username")
try:
    send_request('DELETE,FAKEACCOUNT@fake.com,password123')
except Exception as e:
    print(f"Error occurred: {e} for Fake Email")
try:
    send_request('DELETE,WinnieLewis0,012345')
except Exception as e:
    print(f"Error occurred: {e} for Correct Delete")

print('Add Test')
try:
    send_request('ADD,WinnieLewis1,winnie.lewis1@example.com,password123')
except Exception as e:
    print(f"Error occurred: {e} for Adding duplicate username")
try:
    send_request('ADD,TheRealWinnieLewis1,s3123451@student.rmit.edu.au,password123')
except Exception as e:
    print(f"Error occurred: {e} for Adding duplicate email")
try:
    send_request('ADD,WinnieLewis0,s3123450@student.rmit.edu.au,012345')
except Exception as e:
    print(f"Error occurred: {e} for Adding WinnieLewis0")