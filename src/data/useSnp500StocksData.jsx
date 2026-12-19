import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import ServerURL from "./config";
import { MARKET_STALE_TIME } from "./marketCache";

const fetchSnp500Stocks = async () => {
  const response = await axios.get(`${ServerURL}/stocks/companies/`);
  return response.data;
};

const fetchPricebyTicker = async (ticker) => {
  const response = await axios.get(
    `${ServerURL}/stocks/company/${ticker}/prices/`
  );

  console.log(response.data);

  return response.data;

  // if (Array.isArray(response.data)) {
  //   // If it's an array, convert each element to an object
  //   const prices = response.data.map((priceData) => {
  //     ticker: priceData.ticker || "unknown";
  //   });
  // }
  // return prices;
};

const fetchLatestTechnicals = async (rsMin = null) => {
  const response = await axios.get(`${ServerURL}/stocks/technicals/latest/`, {
    params: rsMin !== null ? { rs_min: rsMin } : {},
  });
  return response.data;
};

const fetchLatestPrices = async () => {
  const response = await axios.get(`${ServerURL}/stocks/prices/latest/`);
  // Keep the query pending through React Query's retries during price imports.
  if (!Array.isArray(response.data) || response.data.length === 0) {
    throw new Error("Latest prices unavailable");
  }
  return response.data;
};

const latestPriceQuery = {
  queryKey: ["fetchLatestPrices"],
  queryFn: fetchLatestPrices,
  staleTime: ({ state }) => state.data?.length ? MARKET_STALE_TIME : 0,
  gcTime: MARKET_STALE_TIME,
  retry: 3,
  refetchOnWindowFocus: true,
};

const fetchLatestTechnicalByTicker = async (ticker) => {
  if (!ticker) {
    return {};
  }

  const response = await axios.get(
    `${ServerURL}/stocks/company/${ticker}/technicals/latest/`
  );
  return response.data;
};

const fetchIndustryPerformanceRankings = async ({ months, country }) => {
  const response = await axios.get(`${ServerURL}/stocks/industries/performance/`, {
    params: {
      months,
      ...(country ? { country } : {}),
    },
  });

  if (!Array.isArray(response.data?.rankings)) {
    throw new Error("Invalid industry rankings response");
  }
  return response.data;
};

export const usePriceDatabyTicker = (ticker) => {
  const {
    isLoading,
    error,
    data: stocks = [],
  } = useQuery({
    queryKey: ["fetchPricesByTicker", ticker],
    queryFn: () => fetchPricebyTicker(ticker),
    enabled: !!ticker,
    placeholderData: [],
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  return { isLoading, error, stocks };
};

export const useSnp500StocksData = () => {
  const {
    isPending,
    isFetching,
    error,
    data: stocks = [],
  } = useQuery({
    queryKey: ["fetchSnp500Stocks"],
    queryFn: () => fetchSnp500Stocks(),
    staleTime: MARKET_STALE_TIME,
    gcTime: MARKET_STALE_TIME,
    refetchOnWindowFocus: true,
  });
  const isLoading = isPending || (isFetching && !stocks?.length);
  return { isLoading, error, stocks };
};

export const useLatestTechnicals = ({ rsMin = null } = {}) => {
  const {
    isPending,
    isFetching,
    error,
    data: technicals = [],
  } = useQuery({
    queryKey: ["fetchLatestTechnicals", rsMin],
    queryFn: () => fetchLatestTechnicals(rsMin),
    staleTime: MARKET_STALE_TIME,
    gcTime: MARKET_STALE_TIME,
    refetchOnWindowFocus: true,
  });

  const isLoading = isPending || (isFetching && !technicals?.length);
  return { isLoading, error, technicals };
};

export const useLatestTechnicalByTicker = (ticker) => {
  const {
    isLoading,
    error,
    data: technical = {},
  } = useQuery({
    queryKey: ["fetchLatestTechnicalByTicker", ticker],
    queryFn: () => fetchLatestTechnicalByTicker(ticker),
    enabled: !!ticker,
    placeholderData: {},
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  return { isLoading, error, technical };
};

export const useLatestPrices = () => {
  const {
    isPending,
    isFetching,
    error,
    data: prices = [],
    refetch,
  } = useQuery(latestPriceQuery);

  const isLoading = isPending || (isFetching && !prices?.length);
  return { isLoading, error, prices, refetch };
};

export const useIndustryPerformanceRankings = ({ months = 3, country = "" } = {}) => {
  const {
    isPending,
    isFetching,
    error,
    data,
    refetch,
  } = useQuery({
    queryKey: ["industryPerformanceRankings", months, country],
    queryFn: () => fetchIndustryPerformanceRankings({ months, country }),
    staleTime: (query) => query.state.data?.rankings?.length ? MARKET_STALE_TIME : 0,
    gcTime: MARKET_STALE_TIME,
    refetchOnWindowFocus: true,
  });

  const isLoading = isPending || (isFetching && !data?.rankings?.length);
  return { isLoading, error, data, refetch };
};

// export default useSnp500StocksData;

export function preloadHomeData(queryClient) {
  const cacheOptions = { staleTime: MARKET_STALE_TIME, gcTime: MARKET_STALE_TIME };
  return Promise.all([
    queryClient.prefetchQuery({
      ...cacheOptions,
      queryKey: ["fetchSnp500Stocks"],
      queryFn: fetchSnp500Stocks,
    }),
    queryClient.prefetchQuery({
      ...cacheOptions,
      queryKey: ["fetchLatestTechnicals", null],
      queryFn: () => fetchLatestTechnicals(null),
    }),
    queryClient.prefetchQuery(latestPriceQuery),
  ]);
}
