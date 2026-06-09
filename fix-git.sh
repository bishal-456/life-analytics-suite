#!/bin/bash
# Run this once to clean up committed build files from git tracking.
# Files are NOT deleted from disk — just removed from version control.

echo "Removing build outputs from git tracking..."
git rm --cached -r dist-vercel/ 2>/dev/null && echo "  ✓ dist-vercel/ untracked"
git rm --cached -r .local/ 2>/dev/null && echo "  ✓ .local/ untracked"
git rm --cached -r attached_assets/ 2>/dev/null && echo "  ✓ attached_assets/ untracked"
git rm --cached .env 2>/dev/null && echo "  ✓ .env untracked (never commit secrets!)"

echo ""
echo "Staging updated .gitignore..."
git add .gitignore

echo ""
echo "Done! Now run: git commit -m 'chore: remove build outputs from tracking' && git push"
