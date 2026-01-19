import { create } from "zustand";

type TransactionRefreshStore = {
  refreshCounter: number;
  triggerRefresh: () => void;
};

/**
 * Global store to trigger transaction history refresh
 * Used to refresh the block explorer when transactions are executed
 */
export const useTransactionRefresh = create<TransactionRefreshStore>(set => ({
  refreshCounter: 0,
  triggerRefresh: () => set(state => ({ refreshCounter: state.refreshCounter + 1 })),
}));
