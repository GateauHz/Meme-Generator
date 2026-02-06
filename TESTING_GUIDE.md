# Testing Guide

Your full-stack meme platform is ready! Here's how to test all the features:

## Setup

1. **Start the server**:
   ```bash
   cd /Users/hanzhun/Documents/cursor_project
   python3 -m http.server 8888
   ```

2. **Open in browser**: http://localhost:8888/index.html

## Test Flow

### 1. View Feed (No Sign-In Required)
- ✅ You should see the feed page with the title "Meme Gallery"
- ✅ If no memes exist yet, you'll see an empty state
- ✅ "Sign In" and "Create Meme" buttons are visible in the header

### 2. Try to Upvote (Without Sign-In)
- ✅ Click any upvote button
- ✅ Should prompt you to sign in

### 3. Sign In with Magic Link
- ✅ Click "Sign In" button
- ✅ Enter your email address
- ✅ Click "Send Magic Link"
- ✅ Check your email for the magic link
- ✅ Click the magic link in your email
- ✅ You should be redirected back and now signed in
- ✅ Header should show your email instead of "Sign In"

### 4. Create a Meme
- ✅ Click "Create Meme" button
- ✅ Upload an image
- ✅ Click "Add text" to add text boxes
- ✅ Type your meme text
- ✅ Drag text to reposition
- ✅ Adjust size with sliders
- ✅ Change colors if desired
- ✅ Click "Post to Gallery" (requires sign-in)
- ✅ Should see success message and redirect to feed

### 5. View Your Posted Meme
- ✅ Your meme should appear at the top of the feed
- ✅ Upvote count should be 0

### 6. Upvote Memes
- ✅ Click the upvote button on any meme
- ✅ Button should turn blue and fill in
- ✅ Count should increase by 1
- ✅ Click again to remove your upvote
- ✅ Button should turn gray and outline only
- ✅ Count should decrease by 1

### 7. Test Real-Time Updates
- ✅ Open the feed in two browser windows
- ✅ Post a meme in one window
- ✅ The new meme should appear instantly in the other window
- ✅ Upvote in one window
- ✅ Count should update instantly in the other window

### 8. Download Meme (Create Page)
- ✅ Go to create page
- ✅ Make a meme
- ✅ Click "Download PNG"
- ✅ Should download the meme to your computer

### 9. Sign Out
- ✅ Click your email in the header
- ✅ Click "Sign Out"
- ✅ Should return to signed-out state
- ✅ Upvote buttons should be disabled

## Features Implemented

✅ Real-time meme feed with InstantDB
✅ Email magic link authentication  
✅ Post memes to gallery (base64 storage)
✅ Upvote/un-upvote system with duplicate prevention
✅ Responsive grid layout
✅ Material design dark theme
✅ Optional authentication (view without sign-in)
✅ Full meme editor with drag, resize, rotate
✅ Download memes as PNG
✅ Real-time synchronization across clients

## Troubleshooting

**Port already in use?**
- Change the port: `python3 -m http.server 9000`
- Update the URL: http://localhost:9000/index.html

**Magic link not working?**
- Check spam/junk folder
- Make sure you're using a real email address
- Try a different email provider

**Memes not loading?**
- Check browser console for errors
- Make sure InstantDB CDN is accessible
- Verify your app ID is correct in `db.js`

**Styling issues?**
- Clear browser cache and hard refresh (Cmd+Shift+R or Ctrl+Shift+R)
- Check that `styles.css` is loading properly

## Next Steps

Want to enhance your app? Consider:
- Add comments on memes
- Add user profiles showing their memes
- Add categories/tags for memes
- Add search and filtering
- Add image compression before upload
- Migrate to external image hosting (Cloudinary)
- Add meme templates
- Add trending/hot algorithm
- Add notifications
