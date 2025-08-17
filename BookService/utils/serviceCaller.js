import axios from 'axios';
import CircuitBreaker from 'opossum';

// Base request function for full URLs
async function axiosCall(config) {
  const response = await axios(config);
  return response.data;
}


const breaker = new CircuitBreaker(axiosCall, {
  timeout: 3000,
  errorThresholdPercentage: 50,
  resetTimeout: 10000,
});

// Optional fallback
breaker.fallback(() => {
  throw new Error('Service is temporarily unavailable');
});

export const callService = (config) => breaker.fire(config);
