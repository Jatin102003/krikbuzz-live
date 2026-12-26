import { apiClient } from './api';

export async function signupUser({ name, email, password }) {
  const { data } = await apiClient.post('/api/auth/signup', {
    email,
    password,
    name,
  });
  return data;
}

export async function loginUser({ email, password }) {
  const { data } = await apiClient.post('/api/auth/login', {
    email,
    password,
  });
  return data;
}

export async function checkHealth(signal) {
  const { data } = await apiClient.get('/api/health', { signal });
  return data;
}
