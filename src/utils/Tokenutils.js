// @ts-nocheck

const SALT = import.meta.env.VITE_TOKEN_SALT || "SKYWARE_SECRET_"; 
const SEPARATOR = "_||_"; 
export const TOKEN_STORAGE_KEY = "boroma_admin_token";

export const encodeToken = (token) => {
    if (!token) return null;
    try {
     
        const dynamicTimestamp = Date.now().toString(36); 
        
    
        const saltedToken = SALT + dynamicTimestamp + SEPARATOR + token;
        
       
        const base64Str = btoa(saltedToken);
        
       
        return base64Str.split('').reverse().join('');
    } catch (error) {
        console.error("Token encoding error:", error);
        return null;
    }
};

export const decodeToken = (encodedToken) => {
    if (!encodedToken) return null;
    try {
        
        const base64Str = encodedToken.split('').reverse().join('');
        
       
        const saltedToken = atob(base64Str);
        
       
        const parts = saltedToken.split(SEPARATOR);
        
    
        if (parts.length === 2 && parts[1] && parts[1].trim().length > 0) {
            return parts[1]; 
        }
        
        return null; 
    } catch (error) {
        console.error("Token decoding error:", error);
        return null;
    }
};

export const saveEncryptedToken = (token) => {
    if (!token) return;
    const encrypted = encodeToken(token);
    if (encrypted) {
        sessionStorage.setItem(TOKEN_STORAGE_KEY, encrypted);
    }
};

export const getDecryptedToken = () => {
    const raw = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;

    if (raw.trim().startsWith("{")) {
        try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed.token === "string" && parsed.token.length > 0) {
                if (!parsed.token.includes(".")) {
                    const decodedInner = decodeToken(parsed.token);
                    if (decodedInner) {
                        saveEncryptedToken(decodedInner);
                        return decodedInner;
                    }
                }
                // Migrate legacy unencrypted token to encrypted format in storage
                saveEncryptedToken(parsed.token);
                return parsed.token;
            }
        } catch {
            return null;
        }
        return null;
    }

    return decodeToken(raw);
};

export const removeEncryptedToken = () => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
};