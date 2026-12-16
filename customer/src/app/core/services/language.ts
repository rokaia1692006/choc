import { Injectable, signal, computed, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type Lang = 'en' | 'ar';

export interface Translations {

  home: string;
  shop: string;
  login: string;
  register: string;
  myOrders: string;
  myAccount: string;
  signOut: string;

  addToCart: string;
  outOfStock: string;

  cart: string;
  emptyCart: string;
  checkout: string;
  remove: string;
  total: string;
  subtotal: string;
  delivery: string;
chooseFlavour: string;
  deliveryDetails: string;
  fullName: string;
  phoneNumber: string;
  streetAddress: string;
  city: string;
  apartment: string;
  notes: string;
  deliveryDate: string;
  placeOrder: string;
  placingOrder: string;
  orderSummary: string;
  createAccount: string;

  myOrdersTitle: string;
  noOrders: string;
  startShopping: string;
  orderPlaced: string;
  cancelOrder: string;
  cancelling: string;
  cancelHint: string;
  preparingNotice: string;

  statusPending: string;
  statusAccepted: string;
  statusPreparing: string;
  statusOutForDelivery: string;
  statusDone: string;
  statusDelivered: string;
  statusCancelled: string;
 
  forgotPassword: string;
  resetPassword: string;
  sendCode: string;
  verifyCode: string;
  setNewPassword: string;
 
  personalDetails: string;
  edit: string;
  saveChanges: string;
  cancel: string;
  changesSaved: string;

  loading: string;
  error: string;
  next: string;
  back: string;
badgeBestseller: string;
badgeNew: string;
badgeCustomise: string;
badgeFlavours: string;
  ourCollection: string;
handcrafted: string;
searchPlaceholder: string;
sortDefault: string;
sortPriceLow: string;
sortPriceHigh: string;
sortNameAZ: string;
noProductsFound: string;
productsCount: string;
flavours: string;
buildYourBox: string;
dateHint: string;
password: string;
passwordHint: string;
confirmPassword: string;
haveAccount: string;
clearCart: string;
buildYourBoxRows: string;
  selectMorePieces: string;
  rowsRemaining: string;
  boxReady: string;
  perPiece: string;
  outOfStockText: string;
  addBoxToCart: string;
  addBarToCart: string;
  selectFlavourContinue: string;
  rowSelected: string;
  rowsSelected: string;
  descKunafaPistachio: string;
  descCaramel: string;
  descCoffee: string;
  descGanache: string;
  descAlmond: string;
  descWhite: string;
  
  aboutUsTitle: string;
  aboutUsDescription:string;
  aboutUsImgAlt: string;
  productDescription:string;
  featuredProducts: string;
  productDetails: string;
  deliveryCalculatedAtCheckout: string;
cityDeliveryNote: string;
tax: string;
}

export const en: Translations = {
  home: 'Home', shop: 'Shop', login: 'Login', register: 'Register',
  productDetails: 'Product Details',
  myOrders: 'My Orders', myAccount: 'My Account', signOut: 'Sign Out',
  addToCart: 'Add to Cart', outOfStock: 'Out of Stock',
  "aboutUsTitle": "About Us",
  "aboutUsDescription": "We craft premium, artisanal chocolates designed to elevate your senses. Every single piece is meticulously handmade using the world's finest cocoa, exquisite local flavors, and an uncompromised passion for perfection. Discover a legacy of luxury sweet tasting.",
  "aboutUsImgAlt": "Chocolate being poured into a confectionery mold",
  cart: 'Cart', emptyCart: 'Your cart is empty', checkout: 'Checkout',
  remove: 'Remove', total: 'Total', subtotal: 'Subtotal', delivery: 'Delivery',
  deliveryDetails: 'Delivery Details', fullName: 'Full Name',
  phoneNumber: 'Phone Number', streetAddress: 'Street Address',
  city: 'City', apartment: 'Apartment / Floor', notes: 'Notes',
  deliveryDate: 'Delivery Date', placeOrder: 'Place Order',
  placingOrder: 'Placing Order...', orderSummary: 'Order Summary',
  createAccount: 'Create an account to track your orders',
  myOrdersTitle: 'My Orders', noOrders: 'You have no orders yet.',
  startShopping: 'Continue Shopping', orderPlaced: 'Placed',
  cancelOrder: 'Cancel Order', cancelling: 'Cancelling...',
  cancelHint: "You can cancel while your order hasn't started being prepared.",
  preparingNotice: 'Your order is being prepared and will be delivered on',
  statusPending: 'Pending', statusAccepted: 'Accepted', statusPreparing: 'Being Prepared',
  statusOutForDelivery: 'Out for delivery', statusDone: 'Done',
  statusDelivered: 'Delivered', statusCancelled: 'Cancelled',
  forgotPassword: 'Forgot Password', resetPassword: 'Password Reset',
  sendCode: 'Send Code', verifyCode: 'Verify Code',
  setNewPassword: 'Set New Password',
  personalDetails: 'Personal Details', edit: 'Edit',
  saveChanges: 'Save Changes', cancel: 'Cancel',
  changesSaved: 'Changes saved successfully.',
  deliveryCalculatedAtCheckout: 'Delivery and taxes calculated at checkout',
cityDeliveryNote: 'Delivery fee varies by city',
tax: 'Tax',
  loading: 'Loading...', error: 'An error occurred.',
  next: 'Next', back: 'Back',
  chooseFlavour: 'Choose Flavour',ourCollection: 'Our Collection',
handcrafted: 'Handcrafted with the finest ingredients',
searchPlaceholder: 'Search chocolates',
sortDefault: 'Sort: Default',
sortPriceLow: 'Price: Low to High',
sortPriceHigh: 'Price: High to Low',
sortNameAZ: 'Name: A-Z',
noProductsFound: 'No products found',
productsCount: 'products',badgeBestseller: 'Bestseller',
badgeNew: 'New',
badgeCustomise: 'Customise',
badgeFlavours: 'Flavours',
buildYourBox: 'Build your box',
flavours: 'Flavours',
dateHint: 'Minimum 2 days from today. Unavailable dates cannot be selected.',
password: 'Password',
passwordHint: 'Min 6 characters',
confirmPassword: 'Confirm Password',
haveAccount: 'Already have an account?',
clearCart: 'Clear Cart',
buildYourBoxRows: 'Build your box (Rows of 4)',
  selectMorePieces: 'Select {{ remaining }} more pieces',
  rowsRemaining: 'rows remaining',
  boxReady: '✓ Box perfectly filled and ready to pack!',
  perPiece: 'per piece',
  outOfStockText: 'Out of stock',
  addBoxToCart: 'Add Box to Cart — EGP',
  addBarToCart: 'Add {{ name }} Bar to Cart — EGP',
  selectFlavourContinue: 'Select a flavour to continue',
  rowSelected: 'Row Selected',
  rowsSelected: 'Rows Selected',
productDescription:'Product Description',
featuredProducts: 'Our Featured Products',
  descKunafaPistachio: 'Rich 70% cacao casing with crispy traditional kunafa and premium pistachio paste.',
  descCaramel: 'Buttery slow-cooked artisan caramel with a delicate flake of sea salt.',
  descCoffee: 'Bold espresso bean infusion mixed into a dark velvety single-origin chocolate base.',
  descGanache: 'Silky smooth, melt-in-your-mouth whipped French cream and cacao filling.',
  descAlmond: 'Roasted California almond slivers buried inside a sweet hint of vanilla chocolate.',
  descWhite: 'Pure, creamy cocoa butter blend offering a wonderfully sweet and velvety experience.',
};

const ar: Translations = {
  
  "aboutUsTitle": "من نحن",
  "aboutUsDescription": "بنعمل شوكولاتة فاخرة بإيدينا وبكل اهتمام. كل قطعة معمولة بعناية من أحسن كاكاو في العالم، ومعاها نكهات بنحبها من عندنا، ومن غير أي تنازل في الجودة. تعالى جرّب الفخامة بطعم جديد.",
  "aboutUsImgAlt": "شوكولاتة بتتصب في القالب",

  home: 'الرئيسية', shop: 'المتجر', login: 'تسجيل الدخول', register: 'اعمل حساب',
  myOrders: 'طلباتي', myAccount: 'حسابي', signOut: 'تسجيل الخروج',
  addToCart: 'ضيف للسلة', outOfStock: 'مش متوفر',
  cart: 'السلة', emptyCart: 'السلة فاضية', checkout: 'كمّل الطلب',
  remove: 'حذف', total: 'الإجمالي', subtotal: 'المجموع', delivery: 'التوصيل',
  deliveryDetails: 'تفاصيل التوصيل', fullName: 'الاسم بالكامل',
  phoneNumber: 'رقم الموبايل', streetAddress: 'العنوان',
  city: 'المدينة', apartment: 'الشقة / الدور', notes: 'ملاحظات',
  deliveryDate: 'تاريخ التوصيل', placeOrder: 'أكّد الطلب',
  placingOrder: 'بنأكد طلبك...', orderSummary: 'ملخص الطلب',
  createAccount: 'اعمل حساب عشان تتابع طلباتك',
  myOrdersTitle: 'طلباتي', noOrders: 'لسه معملتش أي طلب.',
  productDetails: 'تفاصيل المنتج',
  startShopping: 'كمّل تسوق', orderPlaced: 'اتطلب يوم',
  cancelOrder: 'إلغاء الطلب', cancelling: 'بنلغي...',
  featuredProducts: 'منتجاتنا المميزة',
  cancelHint: 'تقدر تلغي طالما لسه مبدأناش نحضّر الطلب.',
  preparingNotice: 'طلبك بيتحضّر وهيوصلك يوم',
  statusPending: 'مستني التأكيد', statusAccepted: 'الطلب اتقبل', statusPreparing: 'بيتحضّر',
  statusOutForDelivery: 'في الطريق ليك', statusDone: 'خلص',
  statusDelivered: 'اتسلّم', statusCancelled: 'ملغي',
  forgotPassword: 'نسيت كلمة السر', resetPassword: 'تغيير كلمة السر',
  sendCode: 'ابعت الكود', verifyCode: 'أكّد الكود',
  setNewPassword: 'اعمل كلمة سر جديدة',
  personalDetails: 'بياناتك', edit: 'تعديل',
  saveChanges: 'احفظ', cancel: 'إلغاء',
  changesSaved: 'اتحفظ.',
  loading: 'بيحمّل...', error: 'حصلت مشكلة.',
  next: 'التالي', back: 'رجوع',
  chooseFlavour: 'اختار النكهة',
  ourCollection: 'مجموعتنا',
handcrafted: 'معمولة بإيدينا من أحسن المكونات',
searchPlaceholder: 'دوّر على شوكولاتة',
sortDefault: 'الترتيب: العادي',
sortPriceLow: 'السعر: من الأقل للأعلى',
sortPriceHigh: 'السعر: من الأعلى للأقل',
sortNameAZ: 'الاسم: أ-ي',
noProductsFound: 'مفيش منتجات',
tax: 'الضريبة',
productsCount: 'منتجات',badgeBestseller: 'الأكثر مبيعاً',
badgeNew: 'جديد',
badgeCustomise: 'خصّص',
badgeFlavours: 'نكهات',
buildYourBox: 'كوّن علبتك',
flavours: 'نكهات',
dateHint: 'أقرب ميعاد بعد يومين من النهارده. الأيام المقفولة مش هتقدر تختارها.',
password: 'كلمة السر',
passwordHint: '٦ حروف على الأقل',
confirmPassword: 'أكّد كلمة السر',
haveAccount: 'عندك حساب؟',
clearCart: 'فضّي السلة',
buildYourBoxRows: 'اختار حشو علبتك (كل ٤ قطع مع بعض)',
  selectMorePieces: 'اختار {{ remaining }} قطع كمان',
  rowsRemaining: 'صفوف فاضلة',
  boxReady: '✓ العلبة اتملت وجاهزة!',
  perPiece: 'للقطعة',
  outOfStockText: 'خلصت الكمية',
  addBoxToCart: 'ضيف العلبة للسلة — جنيه',
  addBarToCart: 'ضيف قالب {{ name }} للسلة — جنيه',
  selectFlavourContinue: 'اختار نكهة عشان تكمّل',
  rowSelected: 'صف واحد مختار',
  rowsSelected: 'صفوف مختارة',
productDescription:'وصف المنتج',
  descKunafaPistachio: 'غلاف غني من الكاكاو بنسبة ٧٠٪ مع كنافة تقليدية مقرمشة ومعجون الفستق الفاخر.',
  descCaramel: 'كراميل حرفي مطبوخ ببطء مع لمسة دقيقة من رقائق ملح البحر.',
  descCoffee: 'مزيج إسبريسو قوي ممزوج بقاعدة شوكولاتة داكنة مخملية فاخرة.',
  descGanache: 'حشوة كاكاو وكريمة فرنسية مخفوقة ناعمة وحريرية تذوب في الفم.',
  descAlmond: 'رقائق اللوز الكاليفورني المحمص داخل لمسة حلوة من شوكولاتة الفانيليا.',
  descWhite: 'مزيج نقي من زبدة الكاكاو الكريمية يقدم تجربة حلوة ومخملية رائعة.',
  deliveryCalculatedAtCheckout: 'التوصيل والضرائب بيتحسبوا وانت بتدفع',
cityDeliveryNote:'سعر التوصيل بيختلف حسب المدينة'
};

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  private _lang = signal<Lang>(this.loadLang());
  current = computed(() => this._lang());
  t = computed(() => this._lang() === 'ar' ? ar : en);
  isArabic = computed(() => this._lang() === 'ar');

  private loadLang(): Lang {
    if (!this.isBrowser) return 'en';
    return (localStorage.getItem('choooc_lang') as Lang) || 'en';
  }

  setLang(lang: Lang) {
    this._lang.set(lang);
    if (this.isBrowser) {
      localStorage.setItem('choooc_lang', lang);
      document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      document.documentElement.setAttribute('lang', lang);
    }
  }

 getproductDisc():string{
  return this._lang() === 'ar' ? ar.productDescription : en.productDescription;
 }
  init() {
    if (this.isBrowser) {
      const lang = this._lang();
      document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      document.documentElement.setAttribute('lang', lang);
    }
  }
  getLanguage():Lang{
    return this._lang();
  }

}