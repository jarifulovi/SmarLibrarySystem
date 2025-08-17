# 🐳 Smart Library System Docker Commands Cheat Sheet

## 📁 **File Structure:**
```
SmarLibrarySystem/
├── start-services.sh          # Start all services
├── stop-services.sh           # Stop all services  
├── UserService/
│   ├── Dockerfile
│   └── .dockerignore
├── BookService/
│   ├── Dockerfile
│   └── .dockerignore
└── LoanService/
    ├── Dockerfile
    └── .dockerignore
```

## 🚀 **Quick Start/Stop:**

### **Start All Services:**
```bash
# From SmarLibrarySystem directory
./start-services.sh
```

### **Stop All Services:**
```bash
# From anywhere
./stop-services.sh
```

## 🔧 **Manual Commands:**

### **Build Images (if needed):**
```bash
# Build all images from SmarLibrarySystem directory
cd UserService && docker build -t userservice:latest .
cd ../BookService && docker build -t bookservice:latest .
cd ../LoanService && docker build -t loanservice:latest .
```

### **Network Management:**
```bash
# Create network (one-time)
docker network create smart-library-network

# List networks
docker network ls

# Inspect network
docker network inspect smart-library-network

# Remove network (cleanup)
docker network rm smart-library-network
```

### **Individual Service Management:**

#### **UserService:**
```bash
# Start
docker run -d \
  --name userservice-container \
  --network smart-library-network \
  -p 3001:3001 \
  -e PORT=3001 \
  -e MONGODB_URI="mongodb+srv://..." \
  -e BOOK_SERVICE_URL="http://bookservice-container:3002" \
  -e LOAN_SERVICE_URL="http://loanservice-container:3003" \
  -e NODE_ENV=production \
  userservice:latest

# Stop
docker stop userservice-container && docker rm userservice-container
```

#### **BookService:**
```bash
# Start
docker run -d \
  --name bookservice-container \
  --network smart-library-network \
  -p 3002:3002 \
  -e PORT=3002 \
  -e MONGODB_URI="mongodb+srv://..." \
  -e USER_SERVICE_URL="http://userservice-container:3001" \
  -e LOAN_SERVICE_URL="http://loanservice-container:3003" \
  -e NODE_ENV=production \
  bookservice:latest

# Stop
docker stop bookservice-container && docker rm bookservice-container
```

#### **LoanService:**
```bash
# Start
docker run -d \
  --name loanservice-container \
  --network smart-library-network \
  -p 3003:3003 \
  -e PORT=3003 \
  -e MONGODB_URI="mongodb+srv://..." \
  -e USER_SERVICE_URL="http://userservice-container:3001" \
  -e BOOK_SERVICE_URL="http://bookservice-container:3002" \
  -e NODE_ENV=production \
  loanservice:latest

# Stop
docker stop loanservice-container && docker rm loanservice-container
```

## 🔍 **Monitoring & Debug:**

### **Check Status:**
```bash
# List running containers
docker ps

# Show all containers (including stopped)
docker ps -a

# Show only library services
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep -E "(userservice|bookservice|loanservice)"
```

### **View Logs:**
```bash
# View logs
docker logs userservice-container
docker logs bookservice-container  
docker logs loanservice-container

# Follow logs (real-time)
docker logs -f userservice-container
```

### **Test Inter-Service Communication:**
```bash
# Test if services can communicate
docker exec userservice-container curl -s http://bookservice-container:3002/
docker exec bookservice-container curl -s http://loanservice-container:3003/
docker exec loanservice-container curl -s http://userservice-container:3001/
```

### **Network Inspection:**
```bash
# See which containers are on the network
docker network inspect smart-library-network

# Get container IPs
docker inspect userservice-container | grep IPAddress
docker inspect bookservice-container | grep IPAddress
docker inspect loanservice-container | grep IPAddress
```

## 🌐 **Service Endpoints:**

After starting all services, they're available at:
- **UserService:** http://localhost:3001
- **BookService:** http://localhost:3002  
- **LoanService:** http://localhost:3003

## 🆘 **Troubleshooting:**

### **If Services Can't Communicate:**
1. Check if all containers are on the same network:
   ```bash
   docker network inspect smart-library-network
   ```

2. Verify environment variables:
   ```bash
   docker exec userservice-container env | grep SERVICE_URL
   ```

3. Test connectivity:
   ```bash
   docker exec userservice-container ping bookservice-container
   ```

### **If Containers Won't Start:**
1. Check if images exist:
   ```bash
   docker images | grep -E "(userservice|bookservice|loanservice)"
   ```

2. Check for port conflicts:
   ```bash
   netstat -tulpn | grep -E "(3001|3002|3003)"
   ```

3. Check container logs:
   ```bash
   docker logs userservice-container
   ```

### **Clean Everything (Nuclear Option):**
```bash
# Stop and remove all containers
docker stop $(docker ps -aq) 2>/dev/null
docker rm $(docker ps -aq) 2>/dev/null

# Remove all images
docker rmi userservice:latest bookservice:latest loanservice:latest 2>/dev/null

# Remove network
docker network rm smart-library-network 2>/dev/null

# Rebuild everything
cd UserService && docker build -t userservice:latest .
cd ../BookService && docker build -t bookservice:latest .  
cd ../LoanService && docker build -t loanservice:latest .
cd .. && ./start-services.sh
```

## 📝 **Key Points:**

✅ **Inter-Service Communication:** Uses container names (e.g., `http://bookservice-container:3002`)
✅ **Custom Network:** All containers on `smart-library-network`  
✅ **Port Mapping:** Host ports 3001, 3002, 3003 mapped to container ports
✅ **Environment Variables:** Each service has proper URLs for other services
✅ **Production Ready:** Uses `NODE_ENV=production` and `npm start`
