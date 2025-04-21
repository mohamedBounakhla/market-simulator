<template>
  <div class="home">
    <MainView msg="Welcome to Your Vue.js + TypeScript App" />
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import MainView from "@/components/HomeView.vue"; // @ is an alias to /src

@Options({
  components: {
      MainView,
  },
})
export default class HomeView extends Vue {}
</script>
