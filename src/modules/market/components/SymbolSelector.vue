<template>
    <div class="symbol-selector">
        <div class="selector-header">
            <span class="label">Symbol:</span>
            <button class="current-symbol" @click="toggleDropdown">
                <span class="symbol-code">{{ currentSymbol }}</span>
                <span class="symbol-name">{{ currentSymbolName }}</span>
                <svg class="dropdown-arrow" :class="{ open: showDropdown }" width="12" height="12">
                    <path d="M2,4 L6,8 L10,4" stroke="currentColor" fill="none" stroke-width="2"/>
                </svg>
            </button>
        </div>

        <div v-show="showDropdown" class="symbol-dropdown" @click.stop>
            <div class="dropdown-search">
                <input
                    v-model="searchTerm"
                    placeholder="Search symbols..."
                    class="search-input"
                    @click.stop
                />
            </div>

            <div class="symbol-tabs">
                <button
                    v-for="tab in tabs"
                    :key="tab"
                    :class="['tab', { active: activeTab === tab }]"
                    @click="activeTab = tab"
                >
                    {{ tab }}
                </button>
            </div>

            <div class="symbol-list">
                <div v-if="loading" class="loading">Loading symbols...</div>
                <div v-else-if="filteredSymbols.length === 0" class="no-results">
                    No symbols found
                </div>
                <div
                    v-for="symbol in filteredSymbols"
                    :key="symbol.code"
                    :class="['symbol-item', { selected: currentSymbol === symbol.code }]"
                    @click="selectSymbol(symbol)"
                >
                    <div class="symbol-info">
                        <span class="code">{{ symbol.code }}</span>
                        <span class="name">{{ symbol.name }}</span>
                    </div>
                    <span class="type-badge" :class="symbol.assetType.toLowerCase()">
                        {{ symbol.assetType }}
                    </span>
                </div>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent, ref, computed, onMounted, onUnmounted } from 'vue';
import { symbolApiClient, type TradingSymbol } from '@/modules/market/api/SymbolApiClient';

export default defineComponent({
    name: 'SymbolSelector',
    props: {
        selected: {
            type: String,
            default: 'BTC'
        }
    },
    emits: ['change'],
    setup(props, { emit }) {
        // State
        const allSymbols = ref<TradingSymbol[]>([]);
        const loading = ref(true);
        const showDropdown = ref(false);
        const searchTerm = ref('');
        const activeTab = ref('ALL');
        const tabs = ['ALL', 'CRYPTO', 'FOREX', 'STOCK'];

        // Use prop value as current symbol
        const currentSymbol = computed(() => props.selected || 'BTC');

        // Computed properties
        const currentSymbolName = computed(() => {
            const symbol = allSymbols.value.find(s => s.code === currentSymbol.value);
            return symbol ? symbol.name : '';
        });

        const filteredSymbols = computed(() => {
            let symbols = [...allSymbols.value];

            // Filter by tab
            if (activeTab.value !== 'ALL') {
                symbols = symbols.filter(s => s.assetType === activeTab.value);
            }

            // Filter by search term
            if (searchTerm.value) {
                const search = searchTerm.value.toLowerCase();
                symbols = symbols.filter(s =>
                    s.code.toLowerCase().includes(search) ||
                    s.name.toLowerCase().includes(search)
                );
            }

            // Only show active symbols
            symbols = symbols.filter(s => s.active);

            return symbols;
        });

        // Methods
        const loadSymbols = async () => {
            try {
                loading.value = true;
                const symbols = await symbolApiClient.getAllSymbols();
                allSymbols.value = symbols;
                console.log('Loaded symbols:', symbols);
            } catch (error) {
                console.error('Failed to load symbols:', error);
                // Use fallback symbols
                allSymbols.value = [
                    {
                        code: 'BTC',
                        name: 'Bitcoin',
                        assetType: 'CRYPTO',
                        baseCurrency: 'BTC',
                        quoteCurrency: 'USD',
                        active: true
                    } as TradingSymbol,
                    {
                        code: 'ETH',
                        name: 'Ethereum',
                        assetType: 'CRYPTO',
                        baseCurrency: 'ETH',
                        quoteCurrency: 'USD',
                        active: true
                    } as TradingSymbol,
                    {
                        code: 'EURUSD',
                        name: 'EUR/USD',
                        assetType: 'FOREX',
                        baseCurrency: 'EUR',
                        quoteCurrency: 'USD',
                        active: true
                    } as TradingSymbol,
                    {
                        code: 'GBPUSD',
                        name: 'GBP/USD',
                        assetType: 'FOREX',
                        baseCurrency: 'GBP',
                        quoteCurrency: 'USD',
                        active: true
                    } as TradingSymbol
                ];
            } finally {
                loading.value = false;
            }
        };

        const toggleDropdown = () => {
            console.log('Toggle dropdown clicked, current state:', showDropdown.value);
            showDropdown.value = !showDropdown.value;
        };

        const selectSymbol = (symbol: TradingSymbol) => {
            console.log('Symbol selected:', symbol.code);
            emit('change', symbol.code);
            showDropdown.value = false;
            searchTerm.value = '';
        };

        const closeDropdown = () => {
            showDropdown.value = false;
            searchTerm.value = '';
        };

        // Click outside handler
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            const selector = document.querySelector('.symbol-selector');
            if (selector && !selector.contains(target)) {
                closeDropdown();
            }
        };

        // Lifecycle
        onMounted(() => {
            loadSymbols();
            document.addEventListener('click', handleClickOutside);
        });

        onUnmounted(() => {
            document.removeEventListener('click', handleClickOutside);
        });

        return {
            allSymbols,
            loading,
            showDropdown,
            searchTerm,
            activeTab,
            tabs,
            currentSymbol,
            currentSymbolName,
            filteredSymbols,
            toggleDropdown,
            selectSymbol,
            closeDropdown
        };
    }
});
</script>

<style scoped>
.symbol-selector {
    position: relative;
    z-index: 100;
}

.selector-header {
    display: flex;
    align-items: center;
    gap: 10px;
}

.label {
    color: #999;
    font-size: 14px;
}

.current-symbol {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: #2a2e39;
    border: 1px solid #444;
    border-radius: 4px;
    cursor: pointer;
    min-width: 180px;
    color: #fff;
    font-size: 14px;
    font-family: inherit;
    transition: all 0.2s;
}

.current-symbol:hover {
    background: #3a3e49;
    border-color: #555;
}

.current-symbol:active {
    background: #4a4e59;
}

.symbol-code {
    font-weight: 600;
    color: #fff;
}

.symbol-name {
    color: #999;
    font-size: 12px;
    margin-left: 4px;
}

.dropdown-arrow {
    margin-left: auto;
    transition: transform 0.2s;
    color: #999;
}

.dropdown-arrow.open {
    transform: rotate(180deg);
}

.symbol-dropdown {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    min-width: 320px;
    background: #1a1a1a;
    border: 1px solid #333;
    border-radius: 8px;
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.6);
    z-index: 1000;
    max-height: 450px;
    display: flex;
    flex-direction: column;
}

.dropdown-search {
    padding: 12px;
    border-bottom: 1px solid #333;
}

.search-input {
    width: 100%;
    padding: 8px 12px;
    background: #2a2e39;
    border: 1px solid #444;
    border-radius: 4px;
    color: #fff;
    font-size: 14px;
}

.search-input:focus {
    outline: none;
    border-color: #0A9D58;
    background: #3a3e49;
}

.symbol-tabs {
    display: flex;
    padding: 8px 12px;
    gap: 8px;
    border-bottom: 1px solid #333;
    background: #0d0d0d;
}

.tab {
    padding: 6px 12px;
    background: transparent;
    border: 1px solid #444;
    border-radius: 4px;
    color: #999;
    font-size: 12px;
    cursor: pointer;
    transition: all 0.2s;
}

.tab:hover {
    background: #2a2e39;
    color: #fff;
}

.tab.active {
    background: #0A9D58;
    border-color: #0A9D58;
    color: #fff;
}

.symbol-list {
    overflow-y: auto;
    max-height: 280px;
    padding: 4px 0;
}

.loading, .no-results {
    padding: 20px;
    text-align: center;
    color: #999;
}

.symbol-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 12px;
    cursor: pointer;
    transition: background 0.2s;
}

.symbol-item:hover {
    background: #2a2e39;
}

.symbol-item.selected {
    background: #2a2e39;
    border-left: 3px solid #0A9D58;
}

.symbol-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.symbol-info .code {
    color: #fff;
    font-weight: 500;
}

.symbol-info .name {
    color: #999;
    font-size: 12px;
}

.type-badge {
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
}

.type-badge.crypto {
    background: #f7931a20;
    color: #f7931a;
}

.type-badge.forex {
    background: #0A9D5820;
    color: #0A9D58;
}

.type-badge.stock {
    background: #4285f420;
    color: #4285f4;
}

.type-badge.commodity {
    background: #9c27b020;
    color: #9c27b0;
}
</style>