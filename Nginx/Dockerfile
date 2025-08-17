# Use official Nginx image
FROM nginx:alpine

# Copy custom configuration
COPY default.conf /etc/nginx/conf.d/default.conf

# Copy wait-for-services script
COPY wait-for-services.sh /wait-for-services.sh
RUN chmod +x /wait-for-services.sh

# Expose port 80
EXPOSE 80

# Start Nginx via the wait-for-services script
ENTRYPOINT ["/wait-for-services.sh"]
