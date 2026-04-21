## Description
loprum iposom

## Authors
Mihindukulasuriya Fernando

Venkat Kiran Illuri

Finnian O'connor

Winnie Lewis - s3884606

## Set up instructions
Step 1 — Log into AWS Academy

    Open your AWS Academy course and click Start Lab

    Wait for the dot next to "AWS" to turn green

    Click AWS to open the AWS Management Console

    Make sure the region in the top-right corner is set to US East (N. Virginia) — us-east-1. Change it if not.

Step 2 — Create the S3 Bucket

As per the Canvas discussion page, manually creating these resources is allowed.
This bucket stores the artist images used by the application.

    In the console search bar, type S3 and open the service

    Click Create bucket

    Bucket name: choose a name and write it down — you will need it later. It must be globally unique (e.g. music-app-yourname-2026). No uppercase letters, no spaces.

    AWS Region: US East (N. Virginia) us-east-1

    Object Ownership: select ACLs enabled → Bucket owner preferred

    Block Public Access: untick the "Block all public access" checkbox, then tick the acknowledgement

    Leave all other settings as default

    Click Create bucket

Step 3.1 — Create the DynamoDB Tables

    In the console search bar, type DynamoDB and open the service

    Click Create table

    Fill in:

        Table name: login

        Partition key: email — type String

        Sort key: leave blank

    Under Table settings, choose Customize settings

    Under Read/write capacity settings, select On-demand

    Click Create table and wait for the status to show Active

Step 3.2 - Create music table

    Click Create table again

    Fill in:

        Table name: music

        Partition key: artist — type String

        Sort key: title — type String

    Under Table settings, choose Customize settings

    Under Read/write capacity settings, select On-demand

    Scroll down to Secondary indexes Add a Local Secondary Index (LSI): (must be done now — cannot be added later)

        Click Create local secondary index

        Sort key: year — type String

        Index name: artist-year-index

        Projected attributes: All

        Click Create index

    Add a Global Secondary Index (GSI):

        Click Create global secondary index

        Partition key: title — type String

        Sort key: artist — type String

        Index name: title-artist-index

        Projected attributes: All

        Click Create index

    Click Create table and wait for the status to show Active

Step 4 — Launch the EC2 Instance

This instance will clone the repository and run the setup scripts automatically.

    In the console search bar, type EC2 and open the service

    Click Launch instances

    Fill in:

        Name: music-app-setup

        AMI: Amazon Linux 2023 (the default selected one)

        Instance type: t3.micro (free tier)

    Key pair: Click Create new key pair

        Name it music-app-key

        Type: RSA, format: .pem

        Click Create key pair — the .pem file will download automatically. Keep this file, you need it to SSH in.

    Network settings — click Edit and configure:

        Allow SSH (port 22) — Source: Anywhere

        Click Add security group rule:

            Type: HTTP, Port: 80, Source: Anywhere

    Advanced details — scroll down to:

        IAM instance profile: select LabInstanceProfile

        User data: copy and paste the resources/userdata.bash script into this field
        **MAKE SURE TO FILL OUT THE RELEVANT DETAILS AT THE TOP OF THE SCRIPT**
        
>
Step 5 - Check it worked

Go to your EC2 instance, and use connect to it's Web CLI.
Run the following command:
> tail /var/log/user-data.log


The last line should read:
> === Setup complete: timestamp ===

