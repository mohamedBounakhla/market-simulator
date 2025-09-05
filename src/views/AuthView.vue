<template>
    <div class="auth-view">
        <div class="auth-container">
            <div class="auth-header">
                <h1>Trading Platform</h1>
                <p>Trade with confidence</p>
            </div>

            <LoginForm @authenticated="onAuthenticated" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import LoginForm from "@/modules/auth/components/LoginForm.vue";

const router = useRouter();

const onAuthenticated = () => {
    // Redirect to dashboard after successful authentication
    router.push('/dashboard');
};
</script>

<style scoped>
.auth-view {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #0d1117;
}

.auth-container {
    width: 100%;
    max-width: 400px;
    padding: 2rem;
}

.auth-header {
    text-align: center;
    margin-bottom: 2rem;
}

.auth-header h1 {
    font-size: 2rem;
    margin-bottom: 0.5rem;
    color: #d9d9d9;
}

.auth-header p {
    color: #b0b0b0;
}
</style>