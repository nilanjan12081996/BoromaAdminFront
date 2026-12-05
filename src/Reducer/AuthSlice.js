import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import errorHandler from "../store/ErrorHandler";

import api from "../store/Api";
import { saveEncryptedToken, removeEncryptedToken } from "../utils/Tokenutils";

export const login = createAsyncThunk(
    'auth/login',
    async (userInput, { rejectWithValue }) => {
        try {
            const response = await api.post('/superadmin/login', userInput);
            if (response?.data?.statusCode === 200 || response?.data?.status_code === 200 || response?.data?.status === true) {
                return response.data;
            } else {
                let errors = errorHandler(response);
                return rejectWithValue(errors);
            }
        } catch (err) {
            let errors = errorHandler(err);
            return rejectWithValue(errors);
        }
    }
);

// export const loginAdmin = createAsyncThunk(
//     'auth/loginAdmin',
//     async (userInput, { rejectWithValue }) => {
//         try {
//             const response = await api.post('/superadmin/login', userInput);
//             if (response?.data?.statusCode === 200 || response?.data?.status_code === 200 || response?.data?.status === true) {
//                 return response.data;
//             } else {
//                 let errors = errorHandler(response);
//                 return rejectWithValue(errors);
//             }
//         } catch (err) {
//             let errors = errorHandler(err);
//             return rejectWithValue(errors);
//         }
//     }
// );

export const forgotPassword = createAsyncThunk(
    'auth/forgotPassword',
    async (userInput, { rejectWithValue }) => {
        try {
            const response = await api.post('/superadmin/forgot-password', userInput);
            if (response?.data?.statusCode === 200 || response?.data?.status_code === 200 || response?.data?.status === true) {
                return response.data;
            } else {
                let errors = errorHandler(response);
                return rejectWithValue(errors);
            }
        } catch (err) {
            let errors = errorHandler(err);
            return rejectWithValue(errors);
        }
    }
);

export const resetPassword = createAsyncThunk(
    'auth/resetPassword',
    async (userInput, { rejectWithValue }) => {
        try {
            const response = await api.post('/superadmin/reset-password', userInput);
            if (response?.data?.statusCode === 200 || response?.data?.status_code === 200 || response?.data?.status === true) {
                return response.data;
            } else {
                let errors = errorHandler(response);
                return rejectWithValue(errors);
            }
        } catch (err) {
            let errors = errorHandler(err);
            return rejectWithValue(errors);
        }
    }
);
export const registerUser = createAsyncThunk(
    'user/register',
    async (userInput, { rejectWithValue }) => {
        try {
            const response = await api.post('auth/register', userInput);
            if (response?.data?.status_code === 201) {
                return response.data;
            } else {
                if (response?.data?.errors) {
                    return rejectWithValue(response.data.errors);
                } else {
                    return rejectWithValue('Something went wrong.');
                }
            }
        } catch (err) {
            return rejectWithValue(err);
        }
    }
)


//for OTP

export const verifyOtp = createAsyncThunk(
    'user/verify-otp',
    async (userInput, { rejectWithValue }) => {
        try {
            const response = await api.post('otpapi', userInput);
            if (response?.data?.status_code === 200) {
                return response.data;
            } else {
                if (response?.data?.errors) {
                    return rejectWithValue(response.data.errors);
                } else {
                    return rejectWithValue('Failed to verify OTP');
                }
            }
        } catch (err) {
            return rejectWithValue(err);
        }
    }
);


export const createSubDomain = createAsyncThunk(
    'auth/createSubDomain',
    async (userInput, { rejectWithValue }) => {

        try {
            const response = await api.post('/sub-domain/create-subdomain', userInput);
            if (response?.data?.status_code === 200) {
                return response.data;
            } else {
                return rejectWithValue(response.data);
            }
        } catch (err) {
            let errors = errorHandler(err);
            return rejectWithValue(errors);
        }
    }
)
export const getSubdomain = createAsyncThunk(
    'auth/getSubdomain',
    async (userInput, { rejectWithValue }) => {

        try {
            const response = await api.get('/domain/get-all-domains', userInput);
            if (response?.data?.status_code === 200) {
                return response.data;
            } else {
                return rejectWithValue(response.data);
            }
        } catch (err) {
            let errors = errorHandler(err);
            return rejectWithValue(errors);
        }
    }
)

const initialState = {
    message: null,
    error: null,
    loading: false,
    isLoggedIn: false,
    currentUser: {},
    subdomain: [],
    loadingLogin: false,
}



//slice part
const AuthSlice = createSlice(
    {
        name: 'auth',
        initialState,
        reducers: {

            clearCurrentUser: (state) => {
                state.currentUser = {};
            },
            resetAfterLoggedIn: () => {
                return { ...initialState, isLoggedIn: true };
            },

            logout: (state) => {
                state.isLoggedIn = false;
                state.currentUser = {};
                state.message = null;
                state.error = null;
                removeEncryptedToken();
                localStorage.removeItem('user_role_id');
                localStorage.removeItem('user_short_name');
                localStorage.removeItem('user_role');
                localStorage.removeItem('user_name');
                localStorage.removeItem('serverDomainInside');
                sessionStorage.clear();
            }
        },
        extraReducers: (builder) => {
            builder
                .addCase(registerUser.pending, (state) => {
                    state.message = null
                    state.loading = true;
                    state.error = null
                })
                .addCase(registerUser.fulfilled, (state, { payload }) => {
                    const { email, user_name, first_name, last_name, password } = payload;
                    state.loading = false;
                    state.message = payload;
                    state.currentUser = {
                        password: password,
                        email: email,
                        user_name: user_name,
                        first_name: first_name,
                        last_name: last_name,
                    };
                })
                .addCase(registerUser.rejected, (state, { payload }) => {
                    state.loading = false;
                    state.error = payload;
                })
                .addCase(verifyOtp.pending, (state) => {
                    state.message = null;
                    state.error = null;
                    state.loading = true;
                })
                .addCase(verifyOtp.fulfilled, (state, { payload }) => {
                    const { message } = payload;
                    state.loading = false;
                    state.currentUser.otp_verified = 1;
                    state.message = message;
                })
                .addCase(verifyOtp.rejected, (state, response) => {
                    state.loading = false;
                    state.message =
                        response.payload !== undefined && response.payload.message
                            ? response.payload.message
                            : 'Something went wrong. Try again later.';
                })

                .addCase(login.pending, (state) => {
                    state.loadingLogin = true;
                    state.isLoggedIn = false;
                    state.error = false;
                })
                .addCase(login.fulfilled, (state, { payload }) => {
                    console.log("Payload", payload);
                    state.isLoggedIn = true;
                    state.message = payload?.message;
                    state.loadingLogin = false;
                    state.error = false;

                    const token = payload?.data?.token || payload?.token || payload?.access_token || payload?.data?.access_token;
                    const role = payload?.data?.role || payload?.role || payload?.role_short_name;
                    const user = payload?.data?.superAdminDto || payload?.user || {};

                    state.currentUser = user;

                    if (token) {
                        saveEncryptedToken(token);
                    }

                    if (role) {
                        sessionStorage.setItem("role", role);
                        localStorage.setItem("user_short_name", role);
                        localStorage.setItem("user_role", role);
                    }
                    if (user?.id || payload?.role_id) {
                        localStorage.setItem("user_role_id", payload?.role_id || user?.id);
                    }
                    if (user?.fullName || user?.email) {
                        localStorage.setItem("user_name", user.fullName || user.email);
                    }
                })

                .addCase(login.rejected, (state, response) => {
                    state.error = true;
                    state.loadingLogin = false;
                    const payload = response?.payload;
                    state.message =
                        payload?.message ||
                        (typeof payload === 'string' ? payload : 'Something went wrong. Try again later.');
                })
                .addCase(forgotPassword.pending, (state) => {
                    state.loading = true;
                })
                .addCase(forgotPassword.fulfilled, (state, { payload }) => {
                    state.loading = false;
                    state.message = payload?.message;
                })
                .addCase(forgotPassword.rejected, (state, { payload }) => {
                    // console.log("Payload: ", payload);
                    state.error = true;
                    state.loading = false;
                    state.message =
                        payload !== undefined && payload.message
                            ? payload.message
                            : 'Something went wrong. Try again later.';
                })
                .addCase(resetPassword.pending, (state) => {
                    state.loading = true;
                })
                .addCase(resetPassword.fulfilled, (state, { payload }) => {
                    state.loading = false;
                    state.message = payload.message
                })
                .addCase(resetPassword.rejected, (state, { payload }) => {
                    // console.log("Payload: ", payload);
                    state.error = true;
                    state.loading = false;
                    state.message =
                        payload !== undefined && payload.message
                            ? payload.message
                            : 'Something went wrong. Try again later.';
                })
                .addCase(createSubDomain.pending, (state) => {
                    state.loading = true
                })
                .addCase(createSubDomain.fulfilled, (state, { payload }) => {
                    state.loading = false
                    state.message = payload
                    state.error = false
                })
                .addCase(createSubDomain.rejected, (state, { payload }) => {
                    state.error = true;
                    state.loading = false;
                    state.message =
                        payload !== undefined && payload.message
                            ? payload.message
                            : 'Something went wrong. Try again later.';
                })
                .addCase(getSubdomain.pending, (state) => {
                    state.loading = false
                })
                .addCase(getSubdomain.fulfilled, (state, { payload }) => {
                    // console.log("Payload: ", payload);
                    const { data } = payload
                    console.log("data: ", data?.[0]?.server_domain);
                    state.loading = false
                    state.subdomain = payload
                    state.error = false
                    localStorage.setItem("serverDomainInside", data?.[0]?.server_domain)
                })
                .addCase(getSubdomain.rejected, (state, { payload }) => {
                    state.error = true;
                    state.loading = false;
                    state.message =
                        payload !== undefined && payload.message
                            ? payload.message
                            : 'Something went wrong. Try again later.';
                })
                // .addCase(loginAdmin.pending, (state) => {
                //     state.loadingLogin = true;
                //     state.isLoggedIn = false;
                //     state.error = false;
                // })
                // .addCase(loginAdmin.fulfilled, (state, { payload }) => {
                //     state.isLoggedIn = true;
                //     state.message = payload?.message;
                //     state.loadingLogin = false;
                //     state.currentUser = payload?.user;
                //     sessionStorage.setItem(
                //         'boroma_admin_token',
                //         JSON.stringify({ token: payload?.token })
                //     );
                //     if (payload?.user?.roleId) {
                //         sessionStorage.setItem('user_role_id', payload?.user?.roleId);
                //     }
                //     if (payload?.user?.roleName) {
                //         sessionStorage.setItem('role', payload?.user?.roleName);
                //     }
                // })
                // .addCase(loginAdmin.rejected, (state, response) => {
                //     state.error = true;
                //     state.loadingLogin = false;
                //     state.message =
                //         response.payload !== undefined && response.payload.message
                //             ? response.payload.message
                //             : 'Something went wrong. Try again later.';
                // })
        }
    }
)

export const { resetAfterLoggedIn, clearCurrentUser, logout } = AuthSlice.actions;
export default AuthSlice.reducer