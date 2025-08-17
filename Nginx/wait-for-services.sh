#!/bin/sh

echo "Waiting for smart-library_userservice..."
while ! nc -z smart-library_userservice 3001; do sleep 1; done
echo "smart-library_userservice ready"

echo "Waiting for smart-library_bookservice..."
while ! nc -z smart-library_bookservice 3002; do sleep 1; done
echo "smart-library_bookservice ready"

echo "Waiting for smart-library_loanservice..."
while ! nc -z smart-library_loanservice 3003; do sleep 1; done
echo "smart-library_loanservice ready"

# Start nginx
nginx -g 'daemon off;'
