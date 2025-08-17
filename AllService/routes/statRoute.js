import express from 'express';
import { retrieveSystemOverview } from '../controllers/statController.js';

const router = express.Router();


router.get('/overview', retrieveSystemOverview);

export default router;