import mongoose from "mongoose";
import axios from "axios";

import User from "../models/userModel.js";
import { callService } from "../utils/serviceCaller.js";


export const registerUser = async (req, res) => {
    try {
        const { name, email, role } = req.body;

        
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({ success: false, message: 'Email already exists' });
        }

        // Create a new user
        const newUser = new User({
            name,
            email,
            role,
        });

        // Save the user to the database
        const savedUser = await newUser.save();

        res.status(201).json({ success: true, message: 'User registered successfully', data: savedUser }); // Created
    } catch (error) {
        console.error('Error registering user:', error);
        res.status(500).json({ success: false, message: 'Failed to register user' });
    }
};


export const updateProfile = async (req, res) => {
    try {
        const userId = req.params.id;
        const updates = req.body;

        
        delete updates._id;

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.status(200).json({ 
            success: true,
            message: 'Profile updated successfully', 
            data: updatedUser
        });
    } catch (error) {
        console.error('Error updating profile:', error);
        res.status(500).json({ success: false, message: 'Failed to update profile' });
    }
};

export const retrieveUserInfo = async (req, res) => {
    try {
        const userId = req.params.id;
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.status(200).json({ success: true, message: 'User info retrieved successfully', data: user });
    } catch (error) {
        console.error('Error retrieving user info:', error);
        res.status(500).json({ success: false, message: 'Failed to retrieve user info' });
    }
};




// state related functions 

export const retrieveTotalUsers = async (req, res) => {
  try {
    const count = await User.countDocuments();
    
    return res.status(200).json({
      success: true,
      data: {
        total_users: count
      }
    });
  } catch (error) {
    console.error("Error retrieving total users count:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

export const retrieveActiveUsers = async (req, res) => {
  try {

    const resp = await callService({
      method: 'get',
      url: `${process.env.LOAN_SERVICE_URL}/api/loans/topBorrowedUsers`
    });

    if (!resp.success) {
      return res.status(400).json({
        success: false,
        message: resp.message || "Failed to retrieve active users from loan service."
      });
    }

    const userStats = resp.data;
    const userIds = userStats.map(u => u.user_id);
    const statMap = new Map(userStats.map(u => [u.user_id, u]));

    
    const users = await User.find({ _id: { $in: userIds } }, 'name');

    
    const response = users.map(user => {
      const stats = statMap.get(user._id.toString());
      return {
        user_id: user._id,
        name: user.name,
        books_borrowed: stats?.books_borrowed || 0,
        current_borrows: stats?.current_borrows || 0
      };
    });

    return res.status(200).json({
      success: true,
      data: response
    });

  } catch (error) {
    console.error("Error retrieving active users:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};