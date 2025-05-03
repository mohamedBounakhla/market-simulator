<template>
  <div class="symbol-selector">
    <span>Symbol:</span>
    <button
      v-for="symbol in symbols"
      :key="symbol"
      :class="{ active: selectedSymbol === symbol }"
      @click="selectSymbol(symbol)"
    >
      {{ symbol }}
    </button>
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";

@Options({
  props: {
    symbols: Array,
    selectedSymbol: String
  },
  emits: ['symbolChanged']
})
export default class SymbolSelector extends Vue {
  symbols!: string[];
  selectedSymbol!: string;

  selectSymbol(symbol: string): void {
    this.$emit('symbolChanged', symbol);
  }
}
</script>

<style scoped lang="scss">
.symbol-selector {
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