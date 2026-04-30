/* eslint-disable */
import * as Router from 'expo-router';

export * from 'expo-router';

declare module 'expo-router' {
  export namespace ExpoRouter {
    export interface __routes<T extends string = string> extends Record<string, unknown> {
      StaticRoutes: `/` | `/_sitemap` | `/auth` | `/modals/book-appointment` | `/modals/km-update` | `/modals/payment` | `/modals/receipt` | `/setup/vehicle` | `/tabs` | `/tabs/` | `/tabs/appointments` | `/tabs/history` | `/tabs/parts` | `/tabs/profile`;
      DynamicRoutes: never;
      DynamicRouteTemplate: never;
    }
  }
}
