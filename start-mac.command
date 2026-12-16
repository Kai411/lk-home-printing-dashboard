#!/bin/bash
# Double-click to start the LK Home Printing dashboard on a Mac.
cd "$(dirname "$0")"
if [ ! -d node_modules ] || [ ! -d .output ]; then echo "First run: installing (takes a minute)..."; npm run setup || exit 1; fi
( sleep 2; open "http://localhost:3000" ) &
echo "Dashboard running at http://localhost:3000  (close this window to stop it)"
npm start
