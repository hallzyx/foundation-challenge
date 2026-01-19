import { useCallback, useEffect, useState } from "react";
import { useTargetNetwork } from "./useTargetNetwork";
import { useTransactionRefresh } from "./useTransactionRefresh";
import { Address, TransactionReceipt } from "viem";
import { usePublicClient } from "wagmi";
import { TransactionWithFunction } from "~~/utils/scaffold-eth";

export type TransactionWithReceipt = TransactionWithFunction & {
  receipt: TransactionReceipt;
  blockTimestamp?: number;
};

export const useContractTransactions = (contractAddress: Address) => {
  const [transactions, setTransactions] = useState<TransactionWithReceipt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { targetNetwork } = useTargetNetwork();
  const client = usePublicClient({ chainId: targetNetwork.id });
  const { refreshCounter } = useTransactionRefresh();

  const fetchTransactions = useCallback(async () => {
    if (!client || !contractAddress) return;

    setIsLoading(true);
    try {
      // Get logs for all events from the contract
      const logs = await client.getLogs({
        address: contractAddress,
        fromBlock: 0n,
        toBlock: "latest",
      });

      // Get unique transaction hashes from logs
      const txHashes = [...new Set(logs.map(log => log.transactionHash))];

      // Fetch full transaction details for each hash
      const txPromises = txHashes.map(async hash => {
        if (!hash) return null;
        try {
          const [tx, receipt] = await Promise.all([
            client.getTransaction({ hash }),
            client.getTransactionReceipt({ hash }),
          ]);

          // Get the block to retrieve the actual timestamp
          let blockTimestamp: number | undefined;
          if (tx.blockNumber) {
            try {
              const block = await client.getBlock({ blockNumber: tx.blockNumber });
              blockTimestamp = Number(block.timestamp) * 1000; // Convert to milliseconds
            } catch (error) {
              console.error(`Error fetching block ${tx.blockNumber}:`, error);
            }
          }

          return {
            ...tx,
            receipt,
            blockTimestamp,
            functionName: "unknown",
            functionArgs: [],
          } as TransactionWithReceipt;
        } catch (error) {
          console.error(`Error fetching tx ${hash}:`, error);
          return null;
        }
      });

      const fetchedTxs = (await Promise.all(txPromises)).filter((tx): tx is TransactionWithReceipt => tx !== null);

      // Sort by block number (newest first)
      fetchedTxs.sort((a, b) => Number(b.blockNumber || 0n) - Number(a.blockNumber || 0n));

      setTransactions(fetchedTxs);
    } catch (error) {
      console.error("Failed to fetch contract transactions:", error);
    } finally {
      setIsLoading(false);
    }
  }, [client, contractAddress]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions, refreshCounter]);

  const refetch = () => {
    if (client && contractAddress) {
      fetchTransactions();
    }
  };

  return { transactions, isLoading, refetch };
};
