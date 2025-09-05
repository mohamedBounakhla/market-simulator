<template>
    <div class="not-found">
        <div class="container">
            <h1>404</h1>
            <h2>Page Not Found</h2>
            <p>The page you're looking for doesn't exist.</p>
            <router-link to="/dashboard" class="back-btn">
                Go to Dashboard
            </router-link>
        </div>
    </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";

@Options({})
export default class NotFoundView extends Vue {}
</script>

<style scoped>
.not-found {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #0d1117;
}

.container {
    text-align: center;
    padding: 2rem;
}

.container h1 {
    font-size: 6rem;
    margin: 0;
    color: #089981;
}

.container h2 {
    font-size: 2rem;
    margin: 1rem 0;
    color: #d9d9d9;
}

.container p {
    color: #b0b0b0;
    margin-bottom: 2rem;
}

.back-btn {
    display: inline-block;
    padding: 0.75rem 1.5rem;
    background: #089981;
    color: white;
    text-decoration: none;
    border-radius: 4px;
    transition: background 0.3s;
}

.back-btn:hover {
    background: #067862;
}
</style>