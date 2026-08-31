#!/usr/bin/env node
import { graphql } from './shopify-graphql.mjs';

const data = await graphql(`{
  fileInput: __type(name: "OnlineStoreThemeFilesUpsertFileInput") {
    inputFields { name type { name kind ofType { name kind ofType { name } } } }
  }
  bodyInput: __type(name: "OnlineStoreThemeFileBodyInput") {
    inputFields { name type { name kind ofType { name kind ofType { name } } } }
  }
  menuUpdate: __type(name: "MenuUpdateInput") {
    inputFields { name type { name kind ofType { name kind ofType { name kind ofType { name } } } } }
  }
  menuItem: __type(name: "MenuItemUpdateInput") {
    inputFields { name type { name kind ofType { name kind ofType { name } } } }
  }
  menuItemCreate: __type(name: "MenuItemCreateInput") {
    inputFields { name type { name kind ofType { name kind ofType { name } } } }
  }
}`);
console.log(JSON.stringify(data, null, 2));
