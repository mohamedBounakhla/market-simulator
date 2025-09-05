<template>
    <div class="auth-form">
        <h2>{{ isLoginMode ? 'Login' : 'Register' }}</h2>

        <form @submit.prevent="handleSubmit">
            <div class="form-group">
                <label for="username">Username:</label>
                <input
                    type="text"
                    id="username"
                    v-model="username"
                    required
                    placeholder="Enter username"
                />
            </div>

            <div class="form-group">
                <label for="password">Password:</label>
                <input
                    type="password"
                    id="password"
                    v-model="password"
                    required
                    placeholder="Enter password"
                />
            </div>

            <div v-if="error" class="error-message">
                {{ error }}
            </div>

            <div class="form-actions">
                <button type="submit" :disabled="loading">
                    {{ loading ? 'Please wait...' : (isLoginMode ? 'Login' : 'Register') }}
                </button>
            </div>
        </form>

        <div class="auth-switch">
      <span v-if="isLoginMode">
        Don't have an account?
        <a href="#" @click.prevent="isLoginMode = false">Register</a>
      </span>
            <span v-else>
        Already have an account?
        <a href="#" @click.prevent="isLoginMode = true">Login</a>
      </span>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { authService } from "@/modules/auth/api/AuthService";

// Emit definition
// eslint-disable-next-line no-undef
const emit = defineEmits<{
    authenticated: [userData: { username: string; role: string }]
}>();

// Form state
const username = ref('');
const password = ref('');
const isLoginMode = ref(true);
const loading = ref(false);
const error = ref('');

const handleSubmit = async () => {
    loading.value = true;
    error.value = '';

    try {
        if (isLoginMode.value) {
            // Login
            const response = await authService.login({
                username: username.value,
                password: password.value
            });

            // Clear form
            username.value = '';
            password.value = '';

            // Emit authenticated event
            emit('authenticated', {
                username: response.username,
                role: response.role
            });

        } else {
            // Register
            await authService.register({
                username: username.value,
                password: password.value
            });

            // After successful registration, automatically login
            const loginResponse = await authService.login({
                username: username.value,
                password: password.value
            });

            // Clear form
            username.value = '';
            password.value = '';

            // Emit authenticated event
            emit('authenticated', {
                username: loginResponse.username,
                role: loginResponse.role
            });
        }
    } catch (err) {
        console.error('Authentication error:', err);
        error.value = err instanceof Error ? err.message : 'Authentication failed';
    } finally {
        loading.value = false;
    }
};
</script>

<style scoped>
.auth-form {
    background: #1e222d;
    border-radius: 8px;
    padding: 30px;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.auth-form h2 {
    margin-top: 0;
    margin-bottom: 20px;
    color: #d9d9d9;
    text-align: center;
}

.form-group {
    margin-bottom: 15px;
}

.form-group label {
    display: block;
    margin-bottom: 5px;
    color: #b0b0b0;
    font-size: 14px;
}

.form-group input {
    width: 100%;
    padding: 10px;
    background: #151924;
    border: 1px solid #2a2e39;
    border-radius: 4px;
    color: #d9d9d9;
    font-size: 14px;
}

.form-group input:focus {
    outline: none;
    border-color: #089981;
}

.error-message {
    background: #f23645;
    color: white;
    padding: 10px;
    border-radius: 4px;
    margin-bottom: 15px;
    font-size: 14px;
}

.form-actions {
    margin-top: 20px;
}

.form-actions button {
    width: 100%;
    padding: 12px;
    background: #089981;
    color: white;
    border: none;
    border-radius: 4px;
    font-size: 16px;
    font-weight: bold;
    cursor: pointer;
    transition: background 0.3s;
}

.form-actions button:hover:not(:disabled) {
    background: #067862;
}

.form-actions button:disabled {
    background: #4a4e57;
    cursor: not-allowed;
}

.auth-switch {
    text-align: center;
    margin-top: 20px;
    color: #b0b0b0;
    font-size: 14px;
}

.auth-switch a {
    color: #089981;
    text-decoration: none;
}

.auth-switch a:hover {
    text-decoration: underline;
}
</style>