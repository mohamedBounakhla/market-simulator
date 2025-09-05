<template>
  <div class="timeframe-selector">
    <span>Timeframe:</span>
    <button
      v-for="timeframe in timeframes"
      :key="timeframe"
      :class="{ active: selectedTimeframe === timeframe }"
      @click="selectTimeframe(timeframe)"
    >
      {{ timeframe }}
    </button>
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";

@Options({
  props: {
    timeframes: Array,
    selectedTimeframe: String
  },
  emits: ['timeframeChanged']
})
export default class TimeframeSelector extends Vue {
  timeframes!: string[];
  selectedTimeframe!: string;

  selectTimeframe(timeframe: string): void {
    this.$emit('timeframeChanged', timeframe);
  }
}
</script>

<style scoped lang="scss">
.timeframe-selector {
  display: flex;
  align-items: center;
  gap: 8px;

  span {
    font-size: 14px;
    color: #758696;
  }
  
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
}
</style>