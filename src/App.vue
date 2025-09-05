<template>
    <div id="app">
        <router-view />
    </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";

@Options({})
export default class App extends Vue {}
</script>

<style>
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    background: #0d1117;
    color: #d9d9d9;
}

#app {
    min-height: 100vh;
}

/* Global scrollbar styles */
::-webkit-scrollbar {
    width: 8px;
    height: 8px;
}

::-webkit-scrollbar-track {
    background: #151924;
}

::-webkit-scrollbar-thumb {
    background: #2a2e39;
    border-radius: 4px;
}

::-webkit-scrollbar-thumb:hover {
    background: #3a3e49;
}
</style>