import axios from 'axios';
import { getDecryptedToken, removeEncryptedToken } from '../utils/Tokenutils';
const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL });
let domain = window.location.origin
const formDataURL = ['product/add-product-images', '/user/update-profile', '/admin/update-subscripiton-plans', '/operation-head/coach/add-coach', '/admin/course/add-course-step-one', '/admin/course/add-course-step-two'];
api.interceptors.request.use((req) => {
  const token = getDecryptedToken();
  req.headers['Content-Type'] = 'application/json';
  if (formDataURL.includes(req.url)) {
    req.headers['Content-Type'] = 'multipart/form-data';
  }
  if (token) {
    req.headers.Authorization = `Bearer ${token}`;
  }
  if (domain) {
    req.headers['Domain'] = domain;
  }
  return req;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && [401, 403].includes(error.response.status)) {
      removeEncryptedToken();
    }
    return Promise.reject(error);
  }
);

export default api;
