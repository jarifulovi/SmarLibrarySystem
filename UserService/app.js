import express from "express";
import dotenv from 'dotenv';

import connectDB from "./config/configDB.js";
import userRoutes from './routes/userRoute.js';


dotenv.config();



const app = express();
const port = process.env.PORT;

// Request logging middleware
app.use((req, res, next) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.url} - ${req.ip}`);
    next();
});

// Middleware to parse JSON
app.use(express.json());

// Connect with mongodb
connectDB();

// Routes
app.use('/api/users', userRoutes);


app.get('/', (req, res) => {
    res.send('User service is running');
});


app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});