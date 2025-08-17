import express from "express";
import { registerUser, retrieveActiveUsers, retrieveUserInfo, updateProfile } from "../controllers/userController.js";


const router = express.Router();


router.post('/', registerUser);

// state routes
router.get('/active', retrieveActiveUsers);

// Generic ID routes
router.patch('/:id', updateProfile);
router.get('/:id', retrieveUserInfo);


export default router;