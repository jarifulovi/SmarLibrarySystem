import express from "express";
import dotenv from 'dotenv';
import connectDB from "./config/configDB.js";
import userRoutes from './routes/userRoute.js';
import bookRoutes from './routes/bookRoute.js';
import loanRoute from './routes/loanRoute.js';
import statRoute from './routes/statRoute.js';
dotenv.config();

const app = express();
const port = process.env.PORT;

// Middleware to parse JSON
app.use(express.json());

// Connect with mongodb
connectDB();

// Routes
app.use('/api/users', userRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/loans', loanRoute);
app.use('/api/stats', statRoute);

app.get('/', (req, res) => {
    res.send('Hello world');
});


app.listen(port, () => {
    console.log(`Server is running on http://localhost${port}`);
});