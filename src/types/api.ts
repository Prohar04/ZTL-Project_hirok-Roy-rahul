/** JSON body returned by every route wrapped in `apiHandler`. */
export type ApiResponse<T> = { data: T } | { error: { code: string; message: string } };
