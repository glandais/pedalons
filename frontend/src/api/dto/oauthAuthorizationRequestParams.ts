export type OauthAuthorizationRequestParams = {
  client_id?: string
  code_challenge?: string
  code_challenge_method?: string
  max_age?: string
  nonce?: string
  prompt?: string
  reauthentication?: string
  redirect_uri?: string
  resource?: string[]
  response_mode?: string
  response_type?: string
  scope?: string
  state?: string
}
