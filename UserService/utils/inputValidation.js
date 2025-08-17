import { body, param, query } from 'express-validator';
import { isValidObjectId } from 'mongoose';

// Common validation patterns
const nameRegex = /^[a-zA-Z0-9 ]{3,20}$/;
const passwordRegex = /^.{3,20}$/;

/**
 * Validates name field
 * @param {string} field - Field name (default: 'name')
 * @param {boolean} isOptional - Whether the field is optional
 * @returns validation chain
 */
export const validateName = (field = 'name', isOptional = false) => {
  let validator = body(field)
    .trim()
    .isLength({ min: 3, max: 20 }).withMessage(`${field} must be between 3-20 characters`)
    .matches(nameRegex).withMessage(`${field} can only contain letters, numbers, and spaces`);

  if (!isOptional) {
    validator = validator.notEmpty().withMessage(`${field} is required`);
  }
  return validator;
};

/**
 * Validates email field
 * @param {string} field - Field name (default: 'email')
 * @param {boolean} isOptional - Whether the field is optional
 * @returns validation chain
 */
export const validateEmail = (field = 'email', isOptional = false) => {
  let validator = body(field)
    .trim()
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail();

  if (!isOptional) {
    validator = validator.notEmpty().withMessage(`${field} is required`);
  }
  return validator;
};

/**
 * Validates password field
 * @param {string} field - Field name (default: 'password')
 * @param {boolean} isOptional - Whether the field is optional
 * @param {number} min - Minimum length (default: 3)
 * @param {number} max - Maximum length (default: 20)
 * @returns validation chain
 */
export const validatePassword = (
  field = 'password',
  isOptional = false,
  min = 3,
  max = 20
) => {
  let validator = body(field)
    .trim()
    .isLength({ min, max }).withMessage(`${field} must be between ${min}-${max} characters`)
    .matches(passwordRegex).withMessage(`${field} must be valid characters`);

  if (!isOptional) {
    validator = validator.notEmpty().withMessage(`${field} is required`);
  }
  return validator;
};

/**
 * Validates role field
 * @param {string} field - Field name (default: 'role')
 * @param {boolean} isOptional - Whether the field is optional
 * @param {string[]} roles - Allowed roles (default: ['student', 'faculty'])
 * @returns validation chain
 */
export const validateRole = (
  field = 'role',
  isOptional = false,
  roles = ['student', 'faculty']
) => {
  let validator = body(field)
    .trim()
    .isIn(roles).withMessage(`${field} must be one of: ${roles.join(', ')}`);

  if (!isOptional) {
    validator = validator.notEmpty().withMessage(`${field} is required`);
  }
  return validator;
};

/**
 * Validates MongoDB ID
 * @param {string} field - Field name (default: 'id')
 * @param {'body'|'param'|'query'} location - Where the ID is expected
 * @returns validation chain
 */
export const validateMongoId = (
  field = 'id',
  location = 'param'
) => {
  const validator = location === 'param' ? param : location === 'query' ? query : body;
  
  return validator(field)
    .trim()
    .notEmpty().withMessage(`${field} is required`)
    .custom((value) => {
      if (!isValidObjectId(value)) {
        throw new Error(`Invalid ${field} format`);
      }
      return true;
    });
};

// Example composed validators
export const validateUserCreation = [
  validateName(),
  validateEmail(),
  validateRole()
];

export const validateUserUpdate = [
  validateName('name', true),
  validateEmail('email', true),
  validateRole('role', true)
];