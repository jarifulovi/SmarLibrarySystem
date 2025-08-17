import express from "express";
import { registerUser, retrieveActiveUsers, retrieveTotalUsers, retrieveUserInfo, updateProfile } from "../controllers/userController.js";


const router = express.Router();


router.post('/', registerUser);
router.patch('/:id', updateProfile);

// state routes - these should come before /:id route
router.get('/stats/total', retrieveTotalUsers);
router.get('/active', retrieveActiveUsers);

// This should be last because it's a catch-all for any ID
router.get('/:id', retrieveUserInfo);

export default router;