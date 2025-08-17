# Use official Node image
FROM node:18

# Set working directory inside container
WORKDIR /app

# Copy package.json and package-lock.json first (for better caching)
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the app
COPY . .

# Set environment variables (can be overridden at runtime)
ENV PORT=3002
ENV NODE_ENV=production

# Expose port 3002 (BookService port)
EXPOSE 3002

# Run the app in production mode
CMD ["npm", "start"]
