export interface JwtPayloadInterface {
    /** Subject: user UUID */
    sub: string
    /** User email */
    email: string
}

export interface JwtRefreshPayloadInterface extends JwtPayloadInterface {
    /** Token type discriminator — ensures a refresh token cannot be used as an access token */
    refresh: true
}
