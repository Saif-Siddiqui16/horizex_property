import { masterApi } from '../baseApi';

export const accountingApi = masterApi.injectEndpoints({
  endpoints: (builder) => ({
    getInvoices: builder.query({
      query: (params) => ({
        url: '/admin/invoices',
        params,
      }),
      transformResponse: (response) => response.data || [],
      providesTags: (result) =>
        result
          ? [...result.map(({ id }) => ({ type: 'Invoices', id })), { type: 'Invoices', id: 'LIST' }]
          : [{ type: 'Invoices', id: 'LIST' }],
    }),
    getPaymentsReceived: builder.query({
      query: (params) => ({
        url: '/admin/payments-received',
        params,
      }),
      transformResponse: (response) => response.data || [],
      providesTags: ['Payments'],
    }),
    getOutstandingDues: builder.query({
      query: () => '/admin/outstanding-dues',
      transformResponse: (response) => response.data || [],
      providesTags: ['Invoices', 'Payments'],
    }),
    // Single Place to Collect Rent
    recordPayment: builder.mutation({
      query: (body) => ({
        url: '/admin/payments',
        method: 'POST',
        body,
      }),
      // CROSS-SCREEN LIVE SYNC (ARCHITECTURE.md Section 2.1)
      invalidatesTags: ['Payments', 'Invoices', 'Units', 'Dashboard', 'BankAccounts'],
    }),
    getBankAccounts: builder.query({
      query: (params) => ({
        url: '/admin/accounts',
        params,
      }),
      transformResponse: (response) => response?.data || response || [],
      providesTags: ['BankAccounts'],
    }),
    createBankAccount: builder.mutation({
      query: (body) => ({
        url: '/admin/accounts',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['BankAccounts'],
    }),
    updateBankAccount: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/admin/accounts/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['BankAccounts'],
    }),
    deleteBankAccount: builder.mutation({
      query: (id) => ({
        url: `/admin/accounts/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['BankAccounts'],
    }),
    getAccountTransactions: builder.query({
      query: ({ accountId, ...params }) => ({
        url: `/admin/accounts/${accountId}/transactions`,
        params,
      }),
      transformResponse: (response) => response?.data || response || {},
      providesTags: ['BankAccounts', 'Payments'],
    }),
    createBankTransaction: builder.mutation({
      query: (body) => ({
        url: '/admin/transactions',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['BankAccounts', 'Payments'],
    }),
    transferBetweenAccounts: builder.mutation({
      query: (body) => ({
        url: '/admin/transfers',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['BankAccounts', 'Payments'],
    }),
    reconcileBankAccount: builder.mutation({
      query: ({ accountId, ...body }) => ({
        url: `/admin/accounts/${accountId}/reconcile`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['BankAccounts', 'Payments'],
    }),
    getBankReconciliations: builder.query({
      query: (accountId) => `/admin/accounts/${accountId}/reconciliations`,
      transformResponse: (response) => response?.data || response || [],
      providesTags: ['BankAccounts'],
    }),
    getAccountReport: builder.query({
      query: ({ accountId, ...params }) => ({
        url: `/admin/accounts/${accountId}/report`,
        params,
      }),
      transformResponse: (response) => response?.data || response || {},
      providesTags: ['BankAccounts', 'Payments'],
    }),
  }),
});

export const {
  useGetInvoicesQuery,
  useGetPaymentsReceivedQuery,
  useGetOutstandingDuesQuery,
  useRecordPaymentMutation,
  useGetBankAccountsQuery,
  useCreateBankAccountMutation,
  useUpdateBankAccountMutation,
  useDeleteBankAccountMutation,
  useGetAccountTransactionsQuery,
  useCreateBankTransactionMutation,
  useTransferBetweenAccountsMutation,
  useReconcileBankAccountMutation,
  useGetBankReconciliationsQuery,
  useGetAccountReportQuery,
} = accountingApi;

