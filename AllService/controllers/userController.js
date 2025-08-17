import mongoose from "mongoose";
import axios from "axios";

import User from "../models/userModel.js";
import { topBorrowedUsers as getTopBorrowedUsers } from "./loanController.js";

export const registerUser = async (req, res) => {
    try {
        const { name, email, role } = req.body;

        
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({ message: 'Email already exists' });
        }

        // Create a new user
        const newUser = new User({
            name,
            email,
            role,
        });

        // Save the user to the database
        const savedUser = await newUser.save();

        
        res.status(201).json({ message: 'User registered successfully', user: savedUser }); // Created
    } catch (error) {
        console.error('Error registering user:', error);
        res.status(500).json({ message: 'Failed to register user' });
    }
};


export const updateProfile = async (req, res) => {
    try {
        const userId = req.params.id;
        const updates = req.body;

        
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID format' });
        }

        
        delete updates._id;

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.status(200).json({ 
            message: 'Profile updated successfully', 
            user: updatedUser
        });
    } catch (error) {
        console.error('Error updating profile:', error);
        
        // Handle Mongoose validation errors
        if (error.name === 'ValidationError') {
            return res.status(400).json({ 
                message: 'Validation failed',
                errors: error.errors 
            });
        }
        
        res.status(500).json({ message: 'Failed to update profile' });
    }
};

export const retrieveUserInfo = async (req, res) => {
    try {
        const userId = req.params.id;
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.status(200).json({ message: 'User info retrieved successfully', user });
    } catch (error) {
        console.error('Error retrieving user info:', error);
        res.status(500).json({ message: 'Failed to retrieve user info' });
    }
};


// state related functions 

export const retrieveActiveUsers = async (req, res) => {
  try {
    // Create mock response object to capture loan controller response
    const mockRes = {
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(data) {
        this.data = data;
        return this;
      }
    };

    // Directly call the loan controller function
    await getTopBorrowedUsers(req, mockRes);

    // Check if loan controller returned an error
    if (!mockRes.data.success) {
      return res.status(mockRes.statusCode || 400).json({
        success: false,
        message: mockRes.data.message || "Failed to retrieve active users."
      });
    }

    const userStats = mockRes.data.data || [];
    const userIds = userStats.map(u => mongoose.Types.ObjectId.isValid(u.user_id) ? u.user_id : null).filter(Boolean);
    const statMap = new Map(userStats.map(u => [u.user_id.toString(), u]));

    // If we already have names from loan controller, we can use those directly
    if (userStats.length > 0 && userStats[0].name) {
      return res.status(200).json({
        success: true,
        data: userStats
      });
    }
    
    // Otherwise fetch additional user details if needed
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