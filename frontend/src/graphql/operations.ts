export const ME_QUERY = `
  query Me {
    me {
      id
      name
      email
    }
  }
`;

export const VAULT_ITEMS_QUERY = `
  query VaultItems($category: VaultCategory, $search: String) {
    vaultItems(category: $category, search: $search) {
      id
      title
      category
      content
      tags
      pinned
      createdAt
      updatedAt
    }
  }
`;

export const REGISTER_MUTATION = `
  mutation Register($name: String!, $email: String!, $password: String!) {
    register(name: $name, email: $email, password: $password) {
      token
      user {
        id
        name
        email
      }
    }
  }
`;

export const LOGIN_MUTATION = `
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      token
      user {
        id
        name
        email
      }
    }
  }
`;

export const LOGOUT_MUTATION = `
  mutation Logout {
    logout
  }
`;

export const CREATE_VAULT_ITEM_MUTATION = `
  mutation CreateVaultItem(
    $title: String!
    $category: VaultCategory!
    $content: String!
    $tags: String
  ) {
    createVaultItem(title: $title, category: $category, content: $content, tags: $tags) {
      id
      title
      category
      content
      tags
      pinned
      createdAt
      updatedAt
    }
  }
`;

export const TOGGLE_PIN_MUTATION = `
  mutation TogglePin($id: ID!, $pinned: Boolean!) {
    togglePinVaultItem(id: $id, pinned: $pinned) {
      id
      pinned
    }
  }
`;

export const DELETE_VAULT_ITEM_MUTATION = `
  mutation DeleteVaultItem($id: ID!) {
    deleteVaultItem(id: $id)
  }
`;
