# Meme Gallery

A full-stack social meme platform built with vanilla JavaScript and InstantDB. Create, share, and upvote memes with real-time updates.

## Features

### Feed Page (index.html)
- Browse all memes in a responsive grid
- Real-time updates when new memes are posted
- Upvote/downvote memes with one click
- View without signing in
- Material design with dark theme

### Create Page (create.html)
- Upload your own images (JPG, PNG, etc.)
- Add multiple text boxes with customizable colors
- Drag text to position it anywhere on the image
- Resize and rotate text boxes individually
- Download your meme as PNG
- Post meme to gallery (requires sign in)

### Authentication
- Email magic link authentication (powered by InstantDB)
- No password required
- View memes without signing in
- Must sign in to post and upvote

## How to Run

1. **Start a local server from this folder**:

   ```bash
   cd /Users/hanzhun/Documents/cursor_project
   python3 -m http.server 8888
   ```

2. **Open the app in your browser**:

   **http://localhost:8888/index.html**

3. **Browse memes** on the feed page, or click **Create Meme** to make your own!

## Tech Stack

- Vanilla JavaScript (no build tools required)
- InstantDB for real-time database and authentication
- Canvas API for meme editing
- CSS Grid for responsive layouts
- Material design principles
