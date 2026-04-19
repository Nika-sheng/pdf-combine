# PDF Merge Website

This project can run in two ways:

- Local desktop use on your own computer
- Public deployment as a website that other people can open in a browser

## Local start

```powershell
cd D:\software\temp\pdf合并
python app.py
```

Then open `http://127.0.0.1:5000`

## Deploy online with Railway

This project now includes a `Dockerfile`, so it can be deployed as a public web app more easily.

### Basic flow

1. Put the `pdf合并` folder into a Git repository
2. Push the repository to GitHub
3. Create a new Railway project
4. Choose `Deploy from GitHub repo`
5. Select this repository
6. After deployment finishes, generate a public domain in Railway

### Notes

- The app reads the `PORT` environment variable automatically
- The production container starts with `gunicorn`
- A health check route is available at `/health`
- Local `.deps` is only for local convenience and is not needed for cloud deployment

## Files added for deployment

- `Dockerfile`: production container image
- `.dockerignore`: exclude local-only files from the container build
- `.gitignore`: keep cache and local dependency folders out of Git

## Important

- If you want other people to use it by opening a URL, you must deploy it to a server platform
- Sending the folder alone does not create a public website
