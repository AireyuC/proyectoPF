import { gql } from '@apollo/client';

// ==========================================
// AUTENTICACIÓN
// ==========================================
export const LOGIN_MUTATION = gql`
  mutation Login($username: String!, $password: String!) {
    login(username: $username, password: $password) {
      token
      userId
      role
      fullName
      permissions
    }
  }
`;

export const GET_ME = gql`
  query GetMe {
    me {
      id
      username
      firstName
      lastName
      roleDisplay
    }
  }
`;

// ==========================================
// CLIENTES
// ==========================================
export const GET_CLIENTS = gql`
  query GetClients($search: String) {
    clients(search: $search) {
      id
      fullName
      ci
      phonePrimary
      phoneReference
      address
      email
      isVip
      notes
      createdAt
      repairsCount
      isRecurrent
    }
  }
`;

export const GET_CLIENTS_PAGINATED = gql`
  query GetClientsPaginated($search: String, $segment: String, $page: Int, $pageSize: Int) {
    clientsPaginated(search: $search, segment: $segment, page: $page, pageSize: $pageSize) {
      totalCount
      page
      pageSize
      totalPages
      countsAll
      countsRecurrent
      countsVip
      countsRecent
      items {
        id
        fullName
        ci
        phonePrimary
        phoneReference
        address
        email
        isVip
        notes
        createdAt
        repairsCount
        isRecurrent
      }
    }
  }
`;

export const CREATE_CLIENT = gql`
  mutation CreateClient($input: ClientInput!) {
    createClient(input: $input) {
      id
      fullName
      phonePrimary
      ci
      phoneReference
      address
      email
      isVip
      notes
      repairsCount
      isRecurrent
    }
  }
`;

export const UPDATE_CLIENT = gql`
  mutation UpdateClient($id: Int!, $input: ClientInput!) {
    updateClient(id: $id, input: $input) {
      id
      fullName
      phonePrimary
      ci
      phoneReference
      address
      email
      isVip
      notes
      repairsCount
      isRecurrent
    }
  }
`;

// ==========================================
// INVENTARIO / PRODUCTOS / CATEGORÍAS
// ==========================================
export const GET_INVENTORY_CATEGORIES = gql`
  query GetInventoryCategories {
    inventoryCategories {
      id
      code
      name
      isSystem
      productsCount
      subcategories {
        id
        categoryId
        name
        productsCount
      }
    }
  }
`;

export const CREATE_INVENTORY_CATEGORY = gql`
  mutation CreateInventoryCategory($name: String!) {
    createInventoryCategory(name: $name) {
      id
      code
      name
      isSystem
      productsCount
    }
  }
`;

export const UPDATE_INVENTORY_CATEGORY = gql`
  mutation UpdateInventoryCategory($id: Int!, $name: String!) {
    updateInventoryCategory(id: $id, name: $name) {
      id
      code
      name
    }
  }
`;

export const DELETE_INVENTORY_CATEGORY = gql`
  mutation DeleteInventoryCategory($id: Int!) {
    deleteInventoryCategory(id: $id)
  }
`;

export const CREATE_INVENTORY_SUBCATEGORY = gql`
  mutation CreateInventorySubcategory($categoryId: Int!, $name: String!) {
    createInventorySubcategory(categoryId: $categoryId, name: $name) {
      id
      categoryId
      name
      productsCount
    }
  }
`;

export const UPDATE_INVENTORY_SUBCATEGORY = gql`
  mutation UpdateInventorySubcategory($id: Int!, $name: String!) {
    updateInventorySubcategory(id: $id, name: $name) {
      id
      categoryId
      name
    }
  }
`;

export const DELETE_INVENTORY_SUBCATEGORY = gql`
  mutation DeleteInventorySubcategory($id: Int!) {
    deleteInventorySubcategory(id: $id)
  }
`;

export const GET_PRODUCTS = gql`
  query GetProducts($search: String, $category: String, $subcategoryId: Int, $lowStockOnly: Boolean) {
    products(search: $search, category: $category, subcategoryId: $subcategoryId, lowStockOnly: $lowStockOnly) {
      id
      name
      category
      categoryId
      categoryName
      subcategoryId
      subcategoryName
      costPrice
      salePrice
      isStockManaged
      stock
      minStock
      location
      isLowStock
    }
  }
`;

export const CREATE_PRODUCT = gql`
  mutation CreateProduct($input: ProductInput!) {
    createProduct(input: $input) {
      id
      name
      category
      categoryId
      categoryName
      subcategoryId
      subcategoryName
      salePrice
      costPrice
      isStockManaged
      stock
      minStock
      location
    }
  }
`;

export const UPDATE_PRODUCT = gql`
  mutation UpdateProduct($id: Int!, $input: ProductInput!) {
    updateProduct(id: $id, input: $input) {
      id
      name
      category
      categoryId
      categoryName
      subcategoryId
      subcategoryName
      salePrice
      costPrice
      isStockManaged
      stock
      minStock
      location
      isLowStock
    }
  }
`;

export const ADJUST_STOCK = gql`
  mutation AdjustStock($id: Int!, $quantityDelta: Int!) {
    adjustStock(id: $id, quantityDelta: $quantityDelta) {
      id
      stock
      isLowStock
    }
  }
`;

// ==========================================
// TALLER & RECEPCIÓN
// ==========================================
export const QUICK_SEARCH_REPAIR_ORDERS = gql`
  query QuickSearchRepairOrders($search: String!, $limit: Int) {
    repairOrders(search: $search, limit: $limit) {
      id
      ticketNumber
      clientName
      clientPhone
      status
      statusDisplay
      estimatedTotal
      remainingBalance
      isQuickService
      isWarrantyClaim
      device {
        brand
        model
        color
      }
    }
  }
`;

export const GET_REPAIR_ORDERS = gql`
  query GetRepairOrders($status: String, $search: String, $clientId: Int) {
    repairOrders(status: $status, search: $search, clientId: $clientId) {
      id
      ticketNumber
      clientId
      clientName
      clientCi
      clientPhone
      clientPhoneReference
      isQuickService
      isWarrantyClaim
      isWarrantyOfWarranty
      parentTicketNumber
      parentDiagnosis
      parentWork
      parentPartsSummary
      parentWarrantyExpiresAt
      parentTotalCollected
      warrantyClaimReason
      warrantyCheckNoCrack
      warrantyCheckNoImpact
      warrantyCheckNoMoisture
      warrantyRefundAmount
      warrantyRefundMethod
      warrantyDiscountApplied
      warrantyClaimsCount
      device {
        id
        brand
        model
        color
        imei
        passcode
        physicalCondition
      }
      issueDescription
      technicianNotes
      authorizedWork
      techObservations
      accessoriesNotes
      status
      statusDisplay
      warranty
      warrantyDisplay
      warrantyExpiresAt
      estimatedTotal
      depositCash
      depositQr
      depositRefunded
      depositRefundMethod
      depositDate
      finalPaymentCash
      finalPaymentQr
      changeAmount
      changeMethod
      totalCollected
      remainingBalance
      costCashOut
      profit
      isAbandoned
      abandonedAt
      abandonmentSalePrice
      deliveryPromiseDate
      createdAt
      deliveredAt
      daysInWorkshop
      isAbandonmentEligible
      invoiceNumber
      invoicePdfKey
      invoicePdfUrl
      invoiceGeneratedAt
      clientSignatureUrl
      clientSignedAt
      signatureToken
      receivedByName
      diagnosedByName
      repairedByName
      deliveredByName
      parts {
        id
        name
        sourceType
        cost
        price
        isPaid
        paidAt
        paidByName
        addsToTotal
        paymentMethod
        supplierId
        supplierName
        createdAt
      }
      photos {
        id
        side
        s3Key
        publicUrl
        createdAt
        fileName
        format
      }
    }
  }
`;

export const GET_REPAIR_ORDER = gql`
  query GetRepairOrder($ticketNumber: String!) {
    repairOrder(ticketNumber: $ticketNumber) {
      id
      ticketNumber
      clientId
      clientName
      clientCi
      clientPhone
      clientPhoneReference
      isQuickService
      isWarrantyClaim
      isWarrantyOfWarranty
      parentTicketNumber
      parentDiagnosis
      parentWork
      parentPartsSummary
      parentWarrantyExpiresAt
      parentTotalCollected
      warrantyClaimReason
      warrantyCheckNoCrack
      warrantyCheckNoImpact
      warrantyCheckNoMoisture
      warrantyRefundAmount
      warrantyRefundMethod
      warrantyDiscountApplied
      warrantyClaimsCount
      device {
        id
        brand
        model
        color
        imei
        passcode
        physicalCondition
      }
      issueDescription
      technicianNotes
      authorizedWork
      techObservations
      accessoriesNotes
      status
      statusDisplay
      warranty
      warrantyDisplay
      warrantyExpiresAt
      estimatedTotal
      depositCash
      depositQr
      depositRefunded
      depositRefundMethod
      depositDate
      finalPaymentCash
      finalPaymentQr
      changeAmount
      changeMethod
      totalCollected
      remainingBalance
      costCashOut
      profit
      isAbandoned
      abandonedAt
      abandonmentSalePrice
      deliveryPromiseDate
      createdAt
      deliveredAt
      daysInWorkshop
      isAbandonmentEligible
      invoiceNumber
      invoicePdfKey
      invoicePdfUrl
      invoiceGeneratedAt
      clientSignatureUrl
      clientSignedAt
      signatureToken
      receivedByName
      diagnosedByName
      repairedByName
      deliveredByName
      parts {
        id
        name
        sourceType
        cost
        price
        isPaid
        paidAt
        paidByName
        addsToTotal
        paymentMethod
        supplierId
        supplierName
        createdAt
      }
      photos {
        id
        side
        s3Key
        publicUrl
        createdAt
        fileName
        format
      }
    }
  }
`;

export const CREATE_REPAIR_ORDER = gql`
  mutation CreateRepairOrder($input: CreateRepairOrderInput!) {
    createRepairOrder(input: $input) {
      id
      ticketNumber
      status
      statusDisplay
      estimatedTotal
      depositCash
      depositQr
      totalCollected
      remainingBalance
      warranty
      accessoriesNotes
      invoiceNumber
      invoicePdfUrl
    }
  }
`;

export const UPDATE_REPAIR_STATUS = gql`
  mutation UpdateRepairStatus(
    $ticketNumber: String!
    $status: String!
    $technicianNotes: String
    $authorizedWork: String
    $techObservations: String
    $accessoriesNotes: String
  ) {
    updateRepairStatus(
      ticketNumber: $ticketNumber
      status: $status
      technicianNotes: $technicianNotes
      authorizedWork: $authorizedWork
      techObservations: $techObservations
      accessoriesNotes: $accessoriesNotes
    ) {
      id
      ticketNumber
      status
      statusDisplay
      technicianNotes
      authorizedWork
      techObservations
      accessoriesNotes
    }
  }
`;

export const ADD_REPAIR_PART = gql`
  mutation AddRepairPart($input: AddRepairPartInput!) {
    addRepairPart(input: $input) {
      id
      name
      sourceType
      cost
      price
      isPaid
      paidAt
      paidByName
      addsToTotal
      paymentMethod
      supplierId
      supplierName
      createdAt
    }
  }
`;

export const REMOVE_REPAIR_PART = gql`
  mutation RemoveRepairPart($partId: Int!) {
    removeRepairPart(partId: $partId) {
      id
      ticketNumber
      estimatedTotal
      remainingBalance
      costCashOut
      profit
      parts {
        id
        name
        sourceType
        cost
        price
        isPaid
        paidAt
        paidByName
        addsToTotal
        paymentMethod
        supplierId
        supplierName
        createdAt
      }
    }
  }
`;

export const DELIVER_REPAIR_ORDER = gql`
  mutation DeliverRepairOrder(
    $ticketNumber: String!
    $finalPaymentCash: Float!
    $finalPaymentQr: Float!
    $isFixed: Boolean!
    $warranty: String
    $warrantyCustomNotes: String
    $accessoriesNotes: String
    $changeAmount: Float
    $changeMethod: String
  ) {
    deliverRepairOrder(
      ticketNumber: $ticketNumber
      finalPaymentCash: $finalPaymentCash
      finalPaymentQr: $finalPaymentQr
      isFixed: $isFixed
      warranty: $warranty
      warrantyCustomNotes: $warrantyCustomNotes
      accessoriesNotes: $accessoriesNotes
      changeAmount: $changeAmount
      changeMethod: $changeMethod
    ) {
      id
      ticketNumber
      status
      statusDisplay
      warranty
      warrantyExpiresAt
      finalPaymentCash
      finalPaymentQr
      changeAmount
      changeMethod
      totalCollected
      remainingBalance
      profit
      deliveredAt
      accessoriesNotes
      invoiceNumber
      invoicePdfUrl
    }
  }
`;

export const REFUND_REPAIR_DEPOSIT = gql`
  mutation RefundRepairDeposit($ticketNumber: String!, $refundCash: Float!, $refundMethod: String, $reason: String) {
    refundRepairDeposit(ticketNumber: $ticketNumber, refundCash: $refundCash, refundMethod: $refundMethod, reason: $reason) {
      id
      ticketNumber
      status
      depositRefunded
      depositRefundMethod
      totalCollected
      invoiceNumber
      invoicePdfUrl
    }
  }
`;

export const DECLARE_REPAIR_ABANDONMENT = gql`
  mutation DeclareRepairAbandonment($ticketNumber: String!, $salePrice: Float, $addToInventory: Boolean) {
    declareRepairAbandonment(ticketNumber: $ticketNumber, salePrice: $salePrice, addToInventory: $addToInventory) {
      id
      ticketNumber
      status
      isAbandoned
      abandonedAt
      abandonmentSalePrice
    }
  }
`;

export const GET_SUPPLIERS = gql`
  query GetSuppliers($search: String) {
    suppliers(search: $search) {
      id
      name
      isInternal
      marketPlace
      boothNumber
      address
      contactName
      phoneReference
      notes
    }
  }
`;

export const CREATE_SUPPLIER = gql`
  mutation CreateSupplier($input: SupplierInput!) {
    createSupplier(input: $input) {
      id
      name
      marketPlace
      boothNumber
    }
  }
`;

export const UPDATE_SUPPLIER = gql`
  mutation UpdateSupplier($id: Int!, $input: SupplierInput!) {
    updateSupplier(id: $id, input: $input) {
      id
      name
      isInternal
      marketPlace
      boothNumber
      address
      contactName
      phoneReference
      notes
    }
  }
`;

export const DELETE_SUPPLIER = gql`
  mutation DeleteSupplier($id: Int!) {
    deleteSupplier(id: $id)
  }
`;

export const GET_SUPPLIER_PARTS_LEDGER = gql`
  query GetSupplierPartsLedger(
    $supplierId: Int
    $isPaid: Boolean
    $startDate: String
    $endDate: String
    $search: String
  ) {
    supplierPartsLedger(
      supplierId: $supplierId
      isPaid: $isPaid
      startDate: $startDate
      endDate: $endDate
      search: $search
    ) {
      id
      ticketNumber
      orderStatus
      orderStatusDisplay
      clientName
      deviceLabel
      name
      sourceType
      cost
      price
      supplierId
      supplierName
      paymentMethod
      isPaid
      addsToTotal
      createdAt
      paidAt
      paidByName
    }
  }
`;

export const PAY_REPAIR_PARTS = gql`
  mutation PayRepairParts($partIds: [Int!]!, $paymentMethod: String!) {
    payRepairParts(partIds: $partIds, paymentMethod: $paymentMethod) {
      id
      isPaid
      paidAt
      paidByName
      paymentMethod
    }
  }
`;

export const UPDATE_REPAIR_QUOTE = gql`
  mutation UpdateRepairQuote(
    $ticketNumber: String!
    $estimatedTotal: Float!
    $technicianNotes: String
    $authorizedWork: String
    $techObservations: String
    $accessoriesNotes: String
    $deliveryPromiseDate: String
    $status: String
  ) {
    updateRepairQuote(
      ticketNumber: $ticketNumber
      estimatedTotal: $estimatedTotal
      technicianNotes: $technicianNotes
      authorizedWork: $authorizedWork
      techObservations: $techObservations
      accessoriesNotes: $accessoriesNotes
      deliveryPromiseDate: $deliveryPromiseDate
      status: $status
    ) {
      id
      ticketNumber
      estimatedTotal
      remainingBalance
      status
      statusDisplay
      technicianNotes
      authorizedWork
      techObservations
      accessoriesNotes
      deliveryPromiseDate
    }
  }
`;

export const GENERATE_REPAIR_INVOICE = gql`
  mutation GenerateRepairInvoice($ticketNumber: String!) {
    generateRepairInvoice(ticketNumber: $ticketNumber) {
      id
      ticketNumber
      invoiceNumber
      invoicePdfKey
      invoicePdfUrl
      invoiceGeneratedAt
    }
  }
`;

// ==========================================
// LIBRO CONTABLE INMUTABLE (ADMIN)
// ==========================================
export const GET_ACCOUNTING_LEDGER = gql`
  query GetAccountingLedger($startDate: String, $endDate: String) {
    accountingLedger(startDate: $startDate, endDate: $endDate) {
      startDate
      endDate
      summary {
        totalCashIn
        totalQrIn
        totalCashOut
        totalQrOut
        totalRevenue
        totalExpenses
        netCash
        netQr
        netProfit
        totalEntriesCount
      }
      entries {
        id
        timestamp
        entryType
        concept
        referenceCode
        cashIn
        qrIn
        cashOut
        qrOut
        netAmount
        userOrTech
        notes
      }
    }
  }
`;

// ==========================================
// VENTAS (POS) Y CIERRE DE CAJA
// ==========================================
export const GET_SALES = gql`
  query GetSales($limit: Int) {
    sales(limit: $limit) {
      id
      userName
      paymentCash
      paymentQr
      total
      createdAt
      items {
        id
        itemName
        isManualEntry
        customName
        quantity
        unitPrice
        subtotal
      }
    }
  }
`;

export const CREATE_SALE = gql`
  mutation CreateSale($input: CreateSaleInput!) {
    createSale(input: $input) {
      id
      userName
      paymentCash
      paymentQr
      discount
      discountNotes
      total
      createdAt
    }
  }
`;

export const GET_DRAWER_SUMMARY = gql`
  query GetDrawerSummary($initialCash: Float, $initialQr: Float) {
    activeDrawerSummary(initialCash: $initialCash, initialQr: $initialQr) {
      date
      initialCash
      initialQr
      todaySalesCash
      todaySalesQr
      todayRepairsCash
      todayRepairsQr
      todayExpensesCash
      todayExpensesQr
      todayMovementsExpensesCash
      todayMovementsExpensesQr
      todayTransferQrToCash
      todayTransferCashToQr
      todayRefundsCash
      todayRefundsQr
      todayChangeQr
      expectedDrawerCash
      expectedBankQr
    }
  }
`;

// (CREATE_CASH_CLOSE legado eliminado; usar CLOSE_CASH_SESSION)

export const GET_CURRENT_CASH_SESSION = gql`
  query GetCurrentCashSession {
    currentCashSession {
      id
      status
      openedAt
      openedByName
      initialCash
      initialQr
      notes
      closedAt
      closedByName
      closeNotes
      salesCash
      salesQr
      repairsCash
      repairsQr
      expensesCash
      manualExpensesCash
      expensesQr
      manualExpensesQr
      depositRefundsCash
      depositRefundsQr
      changeQrOut
      expectedCash
      actualCash
      difference
      expectedQrTotal
      actualQr
      differenceQr
      receiptMinioKey
    }
  }
`;

export const OPEN_CASH_SESSION = gql`
  mutation OpenCashSession($initialCash: Float!, $initialQr: Float, $notes: String) {
    openCashSession(initialCash: $initialCash, initialQr: $initialQr, notes: $notes) {
      id
      status
      openedAt
      openedByName
      initialCash
      initialQr
      notes
    }
  }
`;

export const CLOSE_CASH_SESSION = gql`
  mutation CloseCashSession(
    $actualCash: Float!
    $expensesCash: Float
    $actualQr: Float
    $expensesQr: Float
    $closeNotes: String
    $receiptMinioKey: String
  ) {
    closeCashSession(
      actualCash: $actualCash
      expensesCash: $expensesCash
      actualQr: $actualQr
      expensesQr: $expensesQr
      closeNotes: $closeNotes
      receiptMinioKey: $receiptMinioKey
    ) {
      id
      status
      openedAt
      closedAt
      closedByName
      closeNotes
      initialCash
      initialQr
      manualExpensesCash
      manualExpensesQr
      expectedCash
      actualCash
      difference
      expectedQrTotal
      actualQr
      differenceQr
    }
  }
`;

export const GET_CASH_SESSIONS = gql`
  query GetCashSessions($limit: Int) {
    cashSessions(limit: $limit) {
      id
      status
      openedAt
      openedByName
      initialCash
      initialQr
      notes
      closedAt
      closedByName
      closeNotes
      salesCash
      salesQr
      repairsCash
      repairsQr
      expensesCash
      manualExpensesCash
      expensesQr
      manualExpensesQr
      depositRefundsCash
      depositRefundsQr
      changeQrOut
      expectedCash
      actualCash
      difference
      expectedQrTotal
      actualQr
      differenceQr
    }
  }
`;

export const GET_CASH_MOVEMENTS = gql`
  query GetCashMovements($sessionId: Int) {
    cashMovements(sessionId: $sessionId) {
      id
      cashSessionId
      movementType
      paymentMethod
      amount
      description
      createdByName
      createdAt
    }
  }
`;

export const CREATE_CASH_MOVEMENT = gql`
  mutation CreateCashMovement(
    $movementType: String!
    $amount: Float!
    $description: String!
    $paymentMethod: String
  ) {
    createCashMovement(
      movementType: $movementType
      amount: $amount
      description: $description
      paymentMethod: $paymentMethod
    ) {
      id
      cashSessionId
      movementType
      paymentMethod
      amount
      description
      createdByName
      createdAt
    }
  }
`;

export const DELETE_CASH_MOVEMENT = gql`
  mutation DeleteCashMovement($movementId: Int!) {
    deleteCashMovement(movementId: $movementId)
  }
`;


// ==========================================
// SEGURIDAD: USUARIOS, ROLES & PERMISOS (RBAC)
// ==========================================
export const GET_USERS = gql`
  query GetUsers {
    users {
      id
      username
      firstName
      lastName
      email
      roleDisplay
      roleId
      isAdmin
      permissions
    }
  }
`;

export const GET_ROLES = gql`
  query GetRoles {
    roles {
      id
      name
      description
      isProtected
      permissions
    }
  }
`;

export const GET_PERMISSIONS = gql`
  query GetPermissions {
    permissions {
      id
      code
      name
      description
      module
    }
  }
`;

export const CREATE_USER = gql`
  mutation CreateUser(
    $username: String!
    $password: String!
    $firstName: String
    $lastName: String
    $email: String
    $roleId: Int
  ) {
    createUser(
      username: $username
      password: $password
      firstName: $firstName
      lastName: $lastName
      email: $email
      roleId: $roleId
    ) {
      id
      username
      roleDisplay
    }
  }
`;

export const ASSIGN_USER_ROLE = gql`
  mutation AssignUserRole($userId: Int!, $roleId: Int!) {
    assignUserRole(userId: $userId, roleId: $roleId) {
      id
      username
      roleDisplay
      roleId
    }
  }
`;

export const SYNC_ROLE_PERMISSIONS = gql`
  mutation SyncRolePermissions($roleId: Int!, $permissionCodes: [String!]!) {
    syncRolePermissions(roleId: $roleId, permissionCodes: $permissionCodes) {
      id
      name
      permissions
    }
  }
`;

export const CREATE_ROLE = gql`
  mutation CreateRole($name: String!, $description: String, $permissionCodes: [String!]) {
    createRole(name: $name, description: $description, permissionCodes: $permissionCodes) {
      id
      name
      permissions
    }
  }
`;

export const GET_PHOTO_UPLOAD_SESSION = gql`
  query GetPhotoUploadSession($token: String!) {
    photoUploadSession(token: $token) {
      token
      reservedTicketNumber
      createdByName
      status
      isExpired
      expiresAt
      photos {
        id
        side
        s3Key
        publicUrl
        createdAt
        fileName
        format
      }
    }
  }
`;

export const CREATE_PHOTO_UPLOAD_SESSION = gql`
  mutation CreatePhotoUploadSession {
    createPhotoUploadSession {
      token
      reservedTicketNumber
      createdByName
      status
      isExpired
      expiresAt
      photos {
        id
        side
        s3Key
        publicUrl
        createdAt
        fileName
        format
      }
    }
  }
`;

export const REOPEN_PHOTO_UPLOAD_SESSION = gql`
  mutation ReopenPhotoUploadSession($sessionToken: String!) {
    reopenPhotoUploadSession(sessionToken: $sessionToken) {
      token
      reservedTicketNumber
      status
      isExpired
      expiresAt
    }
  }
`;

export const ROTATE_PHOTO_SESSION_TOKEN = gql`
  mutation RotatePhotoSessionToken($sessionToken: String!) {
    rotatePhotoSessionToken(sessionToken: $sessionToken) {
      token
      reservedTicketNumber
      status
      isExpired
      expiresAt
      photos {
        id
        side
        s3Key
        publicUrl
        createdAt
        fileName
        format
      }
    }
  }
`;

export const FINISH_PHOTO_UPLOAD_SESSION = gql`
  mutation FinishPhotoUploadSession($sessionToken: String!) {
    finishPhotoUploadSession(sessionToken: $sessionToken) {
      token
      reservedTicketNumber
      status
      isExpired
      expiresAt
    }
  }
`;

export const UPLOAD_SESSION_PHOTO = gql`
  mutation UploadSessionPhoto($sessionToken: String!, $side: String!, $imageBase64: String!) {
    uploadSessionPhoto(sessionToken: $sessionToken, side: $side, imageBase64: $imageBase64) {
      id
      side
      s3Key
      publicUrl
      createdAt
      fileName
      format
    }
  }
`;

export const UPLOAD_DEVICE_PHOTO = gql`
  mutation UploadDevicePhoto($ticketNumber: String!, $side: String!, $imageBase64: String!) {
    uploadDevicePhoto(ticketNumber: $ticketNumber, side: $side, imageBase64: $imageBase64) {
      id
      side
      s3Key
      publicUrl
      createdAt
      fileName
      format
    }
  }
`;

export const DISCARD_PHOTO_UPLOAD_SESSION = gql`
  mutation DiscardPhotoUploadSession($sessionToken: String!) {
    discardPhotoUploadSession(sessionToken: $sessionToken)
  }
`;

export const CREATE_QUICK_SERVICE_ORDER = gql`
  mutation CreateQuickServiceOrder($input: CreateQuickServiceInput!) {
    createQuickServiceOrder(input: $input) {
      id
      ticketNumber
      clientId
      clientName
      clientCi
      status
      isQuickService
      estimatedTotal
      issueDescription
      device {
        brand
        model
      }
    }
  }
`;

export const COMPLETE_QUICK_SERVICE_ORDER = gql`
  mutation CompleteQuickServiceOrder(
    $ticketNumber: String!
    $totalPrice: Float!
    $paymentCash: Float!
    $paymentQr: Float!
  ) {
    completeQuickServiceOrder(
      ticketNumber: $ticketNumber
      totalPrice: $totalPrice
      paymentCash: $paymentCash
      paymentQr: $paymentQr
    ) {
      id
      ticketNumber
      status
      estimatedTotal
      totalCollected
    }
  }
`;

export const DISMISS_QUICK_SERVICE_ORDER = gql`
  mutation DismissQuickServiceOrder($ticketNumber: String!, $reason: String) {
    dismissQuickServiceOrder(ticketNumber: $ticketNumber, reason: $reason) {
      id
      ticketNumber
      status
    }
  }
`;

export const CONVERT_QUICK_SERVICE_TO_NORMAL = gql`
  mutation ConvertQuickServiceToNormal($input: ConvertQuickServiceInput!) {
    convertQuickServiceToNormal(input: $input) {
      id
      ticketNumber
      status
      isQuickService
      clientName
      clientPhone
      estimatedTotal
    }
  }
`;

export const CREATE_WARRANTY_CLAIM_ORDER = gql`
  mutation CreateWarrantyClaimOrder($input: CreateWarrantyClaimInput!) {
    createWarrantyClaimOrder(input: $input) {
      id
      ticketNumber
      status
      statusDisplay
      isWarrantyClaim
      isWarrantyOfWarranty
      parentTicketNumber
      clientName
      estimatedTotal
    }
  }
`;

export const RESOLVE_WARRANTY_CLAIM = gql`
  mutation ResolveWarrantyClaim($input: ResolveWarrantyClaimInput!) {
    resolveWarrantyClaim(input: $input) {
      id
      ticketNumber
      status
      statusDisplay
      estimatedTotal
      remainingBalance
      warranty
      warrantyDisplay
      warrantyRefundAmount
      warrantyRefundMethod
      warrantyDiscountApplied
      technicianNotes
      authorizedWork
      deliveryPromiseDate
    }
  }
`;

// ==========================================
// FIRMAS DIGITALES (TALLER OFICIAL + CLIENTE)
// ==========================================
export const GET_OFFICIAL_WORKSHOP_SIGNATURE = gql`
  query GetOfficialWorkshopSignature {
    officialWorkshopSignature {
      hasSignature
      signatureUrl
      signerName
      updatedAt
    }
  }
`;

export const SAVE_OFFICIAL_WORKSHOP_SIGNATURE = gql`
  mutation SaveOfficialWorkshopSignature($imageBase64: String!, $signerName: String) {
    saveOfficialWorkshopSignature(imageBase64: $imageBase64, signerName: $signerName) {
      hasSignature
      signatureUrl
      signerName
      updatedAt
    }
  }
`;

export const CREATE_ORDER_SIGNATURE_TOKEN = gql`
  mutation CreateOrderSignatureToken($ticketNumber: String!, $forceNew: Boolean) {
    createOrderSignatureToken(ticketNumber: $ticketNumber, forceNew: $forceNew) {
      ticketNumber
      token
      isSigned
      signedAt
      clientSignatureUrl
      invoicePdfUrl
    }
  }
`;

export const CLEAR_ORDER_CLIENT_SIGNATURE = gql`
  mutation ClearOrderClientSignature($ticketNumber: String!) {
    clearOrderClientSignature(ticketNumber: $ticketNumber) {
      id
      ticketNumber
      clientSignatureUrl
      clientSignedAt
      signatureToken
      invoicePdfUrl
      invoiceNumber
      invoiceGeneratedAt
    }
  }
`;

export const DELETE_OFFICIAL_WORKSHOP_SIGNATURE = gql`
  mutation DeleteOfficialWorkshopSignature {
    deleteOfficialWorkshopSignature {
      hasSignature
      signatureUrl
      signerName
      updatedAt
    }
  }
`;

export const PUSH_ORDER_TO_SIGNATURE_KIOSK = gql`
  mutation PushOrderToSignatureKiosk($ticketNumber: String!) {
    pushOrderToSignatureKiosk(ticketNumber: $ticketNumber) {
      ticketNumber
      token
      isSigned
    }
  }
`;

export const CLEAR_SIGNATURE_KIOSK = gql`
  mutation ClearSignatureKiosk {
    clearSignatureKiosk
  }
`;

export const SAVE_ORDER_CLIENT_SIGNATURE = gql`
  mutation SaveOrderClientSignature($ticketNumber: String!, $imageBase64: String!) {
    saveOrderClientSignature(ticketNumber: $ticketNumber, imageBase64: $imageBase64) {
      id
      ticketNumber
      clientSignatureUrl
      clientSignedAt
      invoicePdfUrl
      invoiceNumber
      invoiceGeneratedAt
    }
  }
`;

export const GET_SIGNATURE_REQUEST_BY_TOKEN = gql`
  query GetSignatureRequestByToken($token: String!) {
    signatureRequestByToken(token: $token) {
      ticketNumber
      token
      clientName
      deviceLabel
      workSummary
      estimatedTotal
      totalCollected
      remainingBalance
      warrantyDisplay
      isSigned
      signedAt
      clientSignatureUrl
      invoicePdfUrl
    }
  }
`;

export const GET_ACTIVE_KIOSK_SIGNATURE_REQUEST = gql`
  query GetActiveKioskSignatureRequest {
    activeKioskSignatureRequest {
      ticketNumber
      token
      clientName
      deviceLabel
      workSummary
      estimatedTotal
      totalCollected
      remainingBalance
      warrantyDisplay
      isSigned
      signedAt
      clientSignatureUrl
      invoicePdfUrl
    }
  }
`;

export const SUBMIT_REMOTE_CLIENT_SIGNATURE = gql`
  mutation SubmitRemoteClientSignature($token: String!, $imageBase64: String!) {
    submitRemoteClientSignature(token: $token, imageBase64: $imageBase64) {
      ticketNumber
      token
      isSigned
      signedAt
      clientSignatureUrl
      invoicePdfUrl
    }
  }
`;

export const RENDER_RECEIPT_IMAGE = gql`
  mutation RenderReceiptImage($ticketNumber: String!) {
    renderReceiptImage(ticketNumber: $ticketNumber)
  }
`;

export const GET_WORKSHOP_REPORTS = gql`
  query GetWorkshopReports(
    $dateFrom: String
    $dateTo: String
    $channel: String
    $appleOnly: Boolean
  ) {
    workshopReports(
      dateFrom: $dateFrom
      dateTo: $dateTo
      channel: $channel
      appleOnly: $appleOnly
    ) {
      dateFrom
      dateTo
      totalRevenue
      workshopRevenue
      posRevenue
      totalExpenses
      netProfit
      marginPercent
      cashTotal
      qrTotal
      avgRepairHours
      avgRepairHoursApple
      avgRepairHoursOther
      deliveredCount
      repairedCount
      unrepairedCount
      rejectedCount
      abandonedCount
      successRate
      avgTicket
      pendingSupplierDebt
      appleSharePercent
      sameDayPercent
      evolution {
        label
        revenue
        netProfit
      }
      topBrands {
        name
        count
        isApple
      }
      topIphoneModels {
        name
        count
        isApple
      }
      speedBuckets {
        label
        count
        colorKey
      }
      technicians {
        name
        repairedCount
        deliveredCount
        avgRepairHours
      }
    }
  }
`;

// ==========================================
// RESPALDO MANUAL DE BASE DE DATOS (ADMIN)
// ==========================================
export const EXPORT_DATABASE_BACKUP = gql`
  mutation ExportDatabaseBackup {
    exportDatabaseBackup {
      filename
      contentBase64
      sizeBytes
      cashSessionOpen
      generatedAt
    }
  }
`;




