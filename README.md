
MadMaxCat — Complete Edition (Epic)

WHAT'S INCLUDED:
- index.html
- style.css
- game_complete.js (full game logic)
- firebase-config.example.js (drop-in template)
- assets/ (avatars, icons, particle, music/sfx placeholders, boss image)

HOW TO DEPLOY:
1) Replace firebase-config.example.js with your Firebase config and rename to firebase-config.js (if you want global leaderboard).
   - Go to Firebase Console -> Create Project -> Add Web App -> copy config and paste replacing placeholders.
2) Upload all files to GitHub Pages or Vercel (static hosting). Open index.html URL.
3) If using Firebase leaderboard: ensure Realtime Database rules allow read/write or set up authentication as needed.
   - The client code loads firebase compatibility scripts and pushes scores to '/leaderboard_v1' path.

SUGGESTED NEXT STEPS (I can do these for you):
- Replace placeholder audio assets with real music (.ogg/.mp3) and SFX.
- Add server-side verification for scores (to prevent cheating).
- Add multiplayer co-op via WebSockets or Firebase Realtime listeners.
- Polish art and animations (hire artist for sprites/animations) or I can generate more assets.

Enjoy!

