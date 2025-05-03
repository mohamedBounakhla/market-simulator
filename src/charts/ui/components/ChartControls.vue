<template>
  <div class="chart-controls">
    <SymbolSelector 
      :symbols="availableSymbols" 
      :selectedSymbol="currentSymbol"
      @symbolChanged="$emit('symbolChanged', $event)"
    />
    
    <TimeframeSelector
      :timeframes="availableTimeframes"
      :selectedTimeframe="currentTimeframe"
      @timeframeChanged="$emit('timeframeChanged', $event)"
    />
    
    <TimeRangeSelector
      :ranges="timeRanges"
      :selectedRange="currentRange"
      @rangeChanged="$emit('rangeChanged', $event)"
    />
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import SymbolSelector from "./SymbolSelector.vue";
import TimeframeSelector from "./TimeframeSelector.vue";
import TimeRangeSelector from "./TimeRangeSelector.vue";

interface TimeRange {
  id: string;
  label: string;
}

@Options({
  components: {
    SymbolSelector,
    TimeframeSelector,
    TimeRangeSelector
  },
  props: {
    availableSymbols: Array,
    currentSymbol: String,
    availableTimeframes: Array,
    currentTimeframe: String,
    timeRanges: Array,
    currentRange: String
  },
  emits: ['symbolChanged', 'timeframeChanged', 'rangeChanged']
})
export default class ChartControls extends Vue {
  availableSymbols!: string[];
  currentSymbol!: string;
  availableTimeframes!: string[];
  currentTimeframe!: string;
  timeRanges!: TimeRange[];
  currentRange!: string;
}
</script>

<style scoped lang="scss">
.chart-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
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
</style>