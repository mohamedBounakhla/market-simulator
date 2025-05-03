<template>
  <div class="market-simulator">
    <ChartContainer />
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import ChartContainer from "@/charts/ui/components/ChartContainer.vue";

@Options({
  components: {
    ChartContainer
  }
})
export default class HomeView extends Vue {
  // This component now just serves as a container for the chart
}
</script>

<style lang="scss">
/* Global styles */
button {
  padding: 6px 12px;
  background-color: #1e222d;
  color: #d9d9d9;
  border: 1px solid #2a2e39;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.2s ease;

  &:hover {
    background-color: #2a2e39;
  }

  &.active {
    background-color: #2962ff;
    border-color: #2962ff;
    color: white;
  }
}

.market-simulator {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 20px;
  background-color: #0e1217;
  color: #d9d9d9;
}
</style>