import { NameTransliterationDirective } from '../../../shared/directives/name-transliteration.directive';
import {
  buildStandardReceiptDocument,
  buildThermalReceiptDocument,
  openPrintDocument,
  resolvePrinterLayout,
  resolveTempleAddress,
} from '../../../shared/utils/receipt-print.utils';
import { ChangeDetectorRef, Component, DestroyRef, ElementRef, inject, ViewChild } from '@angular/core';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MasterService } from '../../../services/master/master.service';
import { ToastrService } from 'ngx-toastr';
import { TranslateService } from '@ngx-translate/core';
import { TranslateModule } from '@ngx-translate/core';
import { debounceTime, distinctUntilChanged, of, switchMap, catchError, map, Observable } from 'rxjs';
@Component({
  selector: 'app-creditcollection',
  standalone: true,
  imports: [
    MatCheckboxModule,
    MatInputModule,
    MatAutocompleteModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    FormsModule,
    ReactiveFormsModule,
    CommonModule,
    TranslateModule,
      NameTransliterationDirective,
  ],
  templateUrl: './creditcollection.component.html',
  styleUrl: './creditcollection.component.css',
})
export class CreditcollectionComponent {
  nameEntryLanguage: 'en' | 'ml' | 'hi' = 'ml';
  CreditForm: FormGroup;
  creditCollectionData: any[] = [];
  userId: string | null;
  role: string | null;
  CounterId: string | null;
  nakshatham: any[];
  currentDate: string;
  lastBillnumber: number;
  currentBillNumber: string;
  theLastBillNo: string;
  name: string | null;
  fnameCtrl = new FormControl('');
  totalAmount: number = 0;
  PaidMount: number = 0;
  Balanace: number = 0;
  filteredData: any[] = [];
  searchForm: FormGroup;
  today: Date = new Date();
  cancellationReason: string;
  cancelBillNumber: string;
  lang: string | null;
  printerLayOut: string | null;
  templeName: string | null = '';
  templeAddress: string | null = '';
  logo: string | null = '';
  isRegistered: boolean = false;
  isSubmitting: boolean = false;
  allData: any[] = [];
  hasFilteredData: boolean = false;
  duplicateBillData: any;
  private destroyRef = inject(DestroyRef);

  @ViewChild('receiptTemplate') receiptTemplate?: ElementRef<HTMLElement>;
  @ViewChild('duplicateReceiptTemplate') duplicateReceiptTemplate?: ElementRef<HTMLElement>;
  @ViewChild('thermalReceiptTemplate') thermalReceiptTemplate?: ElementRef<HTMLElement>;
  @ViewChild('thermalDuplicateReceiptTemplate') thermalDuplicateReceiptTemplate?: ElementRef<HTMLElement>;

  get resolvedTempleAddress(): string {
    return resolveTempleAddress(this.templeAddress);
  }

  constructor(
    private service: MasterService,
    private fb: FormBuilder,
    private notification: ToastrService,
    private ts: TranslateService,
    private cdr: ChangeDetectorRef
  ) {
    this.lang = localStorage.getItem('Language');
    this.templeName = localStorage.getItem('TempleName');
    this.templeAddress = localStorage.getItem('Address');
    const userLang = navigator.language || 'en';
    const languageCode = userLang.split('-')[0];
    this.ts.setDefaultLang(languageCode);
    this.ts.use(this.lang || 'en');
    this.userId = localStorage.getItem('LoginId');
    this.role = localStorage.getItem('Role');
    this.CounterId = localStorage.getItem('counterId');
    this.printerLayOut = localStorage.getItem('Printer');
    this.name = localStorage.getItem('name');
    this.logo = this.service.getCachedLogo();
    this.service.syncLogo(this.destroyRef, (rawLogo) => {
      this.logo = rawLogo;
    });
    this.CreditForm = this.fb.group({
      BillNo: ['',],
      Name: ['', [Validators.required]],
      Mobile: ['', Validators.required],
      Address: [''],
      MID: ['', Validators.required],
      TrnsMode: ['CS'],
      RefNo: ['0'],
      Amount: ['', [Validators.required]],
      Remarks: [''],
      UserId: [this.userId],
      CounterId: [this.CounterId],
    });
  }

  ngOnInit() {
    this.searchForm = this.fb.group({
      searchBillDate: [''],
      searchBillNo: [''],
    });
    this.currentDate = this.getCurrentDateMMYY();
    // this.getBillNumber();
    this.instanoValidation();
    this.loadAllCreditCollection();

    this.searchForm
      .get('searchBillNo')
      ?.valueChanges.pipe(
        debounceTime(350),
        distinctUntilChanged(),
        switchMap((val: string) => {
          const searchValue = (val || '').trim();
          if (!searchValue) {
            return this.service
              .getNadavaravBillNumber({ Type: 'DevoteeDue', Code: '' })
              .pipe(
                map((res) => ({
                  rows: Array.isArray(res) ? res : [],
                  searchValue: '',
                  matchedMid: undefined,
                  allowUnmatchedFallback: true,
                })),
                catchError(() =>
                  of({
                    rows: [],
                    searchValue: '',
                    matchedMid: undefined,
                    allowUnmatchedFallback: true,
                  })
                )
              );
          }
          const currentMid = (this.CreditForm.get('MID')?.value ?? '').toString().trim();
          return this.fetchDueRowsWithFallback(searchValue, currentMid);
        })
      )
      .subscribe((res) => {
        if (!res) return;
        this.applyCreditCollectionData(
          res.rows,
          res.searchValue,
          res.matchedMid,
          res.allowUnmatchedFallback
        );
      });

    this.CreditForm.get('Mobile')
      ?.valueChanges.pipe(debounceTime(500))
      .subscribe((val: string) => {
        const clean = (val || '').trim();
        if (clean.length === 10) {
          this.checkMobileRegistration();
        }
      });
  }

  onSearchByBillDate(): void {
    const searchBillDate = this.searchForm.value.searchBillDate;

    if (searchBillDate) {
      const formattedSearchDate = new Date(searchBillDate).toLocaleDateString(
        'en-GB'
      );

      this.filteredData = this.creditCollectionData.filter((item) => {
        const itemBillDate = new Date(item.BillDate).toLocaleDateString(
          'en-GB'
        );
        return itemBillDate === formattedSearchDate;
      });
    } else {
      this.filteredData = this.creditCollectionData;
    }
  }

  onSearchByBillNumber(): void {
    const searchValue = this.searchForm.value.searchBillNo?.trim();

    // If nothing is entered, show all data
    if (!searchValue) {
      this.filteredData = this.creditCollectionData;
      return;
    }

    const lowerSearch = searchValue.toLowerCase();

    this.filteredData = this.creditCollectionData.filter((item) => {
      const billNoMatch = item.BillNo?.toString()
        .toLowerCase()
        .includes(lowerSearch);
      const mobileMatch = item.MobileNo?.toString()
        .toLowerCase()
        .includes(lowerSearch);
      const namematch = item.Name?.toString()
        .toLowerCase()
        .includes(lowerSearch);
      return billNoMatch || mobileMatch || namematch;
    });
  }

  resetSearch(): void {
    this.searchForm.reset();
    this.filteredData = [...this.creditCollectionData];
  }

  instanoValidation() {
    this.CreditForm.get('TrnsMode')?.valueChanges.subscribe((mode) => {
      const instNoControl = this.CreditForm.get('Remarks');
      if (mode === 'UP') {
        instNoControl?.setValidators([Validators.required]);
      } else {
        instNoControl?.clearValidators();
      }
      instNoControl?.updateValueAndValidity();
    });
  }

  private isDueRow(item: any): boolean {
    const mode = this.getRowTrnsMode(item);
    const paidStatus = String(item?.PaidStatus ?? '').trim().toUpperCase();
    return mode === 'due' || mode === 'cr' || mode === 'credit/due' || paidStatus === 'N';
  }

  private clearCreditCollectionData() {
    this.allData = [];
    this.creditCollectionData = [];
    this.filteredData = [];
    this.hasFilteredData = false;
  }

  loadAllCreditCollection() {
    this.service
      .getNadavaravBillNumber({ Type: 'DevoteeDue', Code: '' })
      .subscribe({
        next: (data) => {
          const rows = Array.isArray(data) ? data : [];
          this.applyCreditCollectionData(rows, '', undefined, true);
        },
        error: () => {
          this.clearCreditCollectionData();
        },
      });
  }

  getCreditCollection(explicitSearch?: string, matchedMid?: string) {
    const searchValue = (
      explicitSearch ??
      this.searchForm.get('searchBillNo')?.value ??
      ''
    )
      .toString()
      .trim();
    if (!searchValue) {
      this.loadAllCreditCollection();
      return;
    }
    const cleanMid = (matchedMid ?? this.CreditForm.get('MID')?.value ?? '')
      .toString()
      .trim();
    this.fetchDueRowsWithFallback(searchValue, cleanMid).subscribe({
      next: (res) => {
        this.applyCreditCollectionData(
          res.rows,
          res.searchValue,
          res.matchedMid,
          res.allowUnmatchedFallback
        );
      },
      error: () => {
        this.clearCreditCollectionData();
      },
    });
  }

  private fetchDueRowsWithFallback(
    searchValue: string,
    matchedMid?: string
  ): Observable<{
    rows: any[];
    searchValue: string;
    matchedMid?: string;
    allowUnmatchedFallback: boolean;
  }> {
    const queryByCode = (code: string) =>
      this.service
        .getNadavaravBillNumber({ Type: 'DevoteeDue', Code: code })
        .pipe(
          map((res) => (Array.isArray(res) ? res : [])),
          catchError(() => of([]))
        );

    return queryByCode(searchValue).pipe(
      switchMap((rows) => {
        if (rows.length > 0) {
          return of({ rows, searchValue, matchedMid, allowUnmatchedFallback: true });
        }
        if (matchedMid && matchedMid !== searchValue) {
          return queryByCode(matchedMid).pipe(
            switchMap((midRows) => {
              if (midRows.length > 0) {
                return of({ rows: midRows, searchValue, matchedMid, allowUnmatchedFallback: true });
              }
              return queryByCode('').pipe(
                map((allRows) => ({
                  rows: allRows,
                  searchValue,
                  matchedMid,
                  allowUnmatchedFallback: false,
                }))
              );
            })
          );
        }
        return queryByCode('').pipe(
          map((allRows) => ({
            rows: allRows,
            searchValue,
            matchedMid,
            allowUnmatchedFallback: false,
          }))
        );
      })
    );
  }

  private getRowTrnsMode(item: any): string {
    return String(item?.TrnsMode ?? item?.Trnsmode ?? item?.trnsMode ?? '')
      .trim()
      .toLowerCase();
  }

  private hasRowIdentifier(item: any): boolean {
    return Boolean(
      String(item?.MobileNo ?? item?.Mobile ?? item?.mobileNo ?? item?.mobile ?? '').trim() ||
        String(item?.MID ?? item?.Mid ?? item?.mid ?? '').trim() ||
        String(item?.BillNo ?? '').trim() ||
        String(item?.Name ?? '').trim()
    );
  }

  private matchesCreditSearch(
    item: any,
    searchValue: string,
    matchedMid?: string
  ): boolean {
    const normalizedSearch = searchValue.toLowerCase();
    const mobile = String(
      item.MobileNo ?? item.Mobile ?? item.mobileNo ?? item.mobile ?? ''
    )
      .trim()
      .toLowerCase();
    const mid = String(item.MID ?? item.Mid ?? item.mid ?? '').trim();
    const billNo = String(item.BillNo ?? '').trim().toLowerCase();
    const name = String(item.Name ?? '').trim().toLowerCase();

    return Boolean(
      (mobile && mobile.includes(normalizedSearch)) ||
      (mid && (mid === searchValue || (matchedMid && mid === matchedMid))) ||
      (billNo && billNo.includes(normalizedSearch)) ||
      (name && name.includes(normalizedSearch))
    );
  }

  private applyCreditCollectionData(
    data: any,
    searchValue: string,
    matchedMid?: string,
    allowUnmatchedFallback: boolean = true
  ) {
    const rows = Array.isArray(data) ? data : [];
    const trimmedSearch = (searchValue || '').trim();

    if (!trimmedSearch) {
      this.allData = rows;
      this.creditCollectionData = rows
        .filter((item: any) => this.isDueRow(item))
        .sort((a: any, b: any) => {
          const billA = Number(a.BillNo) || 0;
          const billB = Number(b.BillNo) || 0;
          return billA - billB;
        });
      this.filteredData = [...this.creditCollectionData];
      this.hasFilteredData = this.filteredData.length > 0;
      return;
    }

    const dueRows = rows
      .filter((item: any) => this.isDueRow(item))
      .sort((a: any, b: any) => {
        const billA = Number(a.BillNo) || 0;
        const billB = Number(b.BillNo) || 0;
        return billA - billB;
      });

    const matches = dueRows.filter((item: any) =>
      this.matchesCreditSearch(item, trimmedSearch, matchedMid)
    );

    if (!allowUnmatchedFallback) {
      this.allData = rows.filter((item: any) =>
        this.matchesCreditSearch(item, trimmedSearch, matchedMid)
      );
      this.creditCollectionData = dueRows;
      this.filteredData = matches;
    } else {
      // Keep only rows matching the searched devotee/bill whenever identifiers are present
      // so credit payments from other devotees cannot leak into Total Paid.
      this.allData =
        matches.length > 0
          ? rows.filter(
              (item: any) =>
                !this.hasRowIdentifier(item) ||
                this.matchesCreditSearch(item, trimmedSearch, matchedMid)
            )
          : rows;
      this.creditCollectionData = dueRows;
      // When queried specifically by Code, display returned due rows even if the
      // backend omits MobileNo/MID columns.
      this.filteredData =
        matches.length > 0 ? matches : [...this.creditCollectionData];
    }
    this.hasFilteredData = this.filteredData.length > 0;
  }

  formatBillDate(value: any): string {
    if (!value) return '';
    if (typeof value === 'string') {
      const trimmed = value.trim();
      const ddmmyyyy = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
      if (ddmmyyyy) {
        return `${ddmmyyyy[1]}/${ddmmyyyy[2]}/${ddmmyyyy[3]}`;
      }
    }
    const parsed = new Date(value);
    if (isNaN(parsed.getTime())) {
      return String(value);
    }
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const year = parsed.getFullYear();
    return `${day}/${month}/${year}`;
  }

  private getCurrentDateMMYY(): string {
    const now = new Date();
    const month = ('0' + (now.getMonth() + 1)).slice(-2);
    const year = now.getFullYear().toString().slice(-2);
    return `${month}${year}`;
  }
  // getBillNumber() {
  //   const payLoad = {
  //     Type: 'MaxBillnoCredit',
  //     code: '',
  //   };
  //   this.service.getNadavaravBillNumber(payLoad).subscribe({
  //     next: (data) => {
  //       this.lastBillnumber = data[0].billno;
  //       this.theLastBillNo =
  //         'CR' + this.lastBillnumber.toString() + '/' + this.currentDate;

  //       this.currentBillNumber =
  //         (this.lastBillnumber + 1).toString() + '/' + this.currentDate;

  //       this.CreditForm.patchValue({
  //         BillNo: this.theLastBillNo,
  //       });
  //     },
  //   });
  // }

  onSubmit() {
    // console.log(this.CreditForm.value, 'checking values hai');
    if (this.CreditForm.valid) {
      this.isSubmitting = true;
      const payLoad = {
        BillNo: this.CreditForm.value.BillNo,
        RefNo: this.CreditForm.value.RefNo,
        Amount: this.CreditForm.value.Amount,
        TrnsMode: this.CreditForm.value.TrnsMode,
        UserId: this.userId,
        CounterId: this.CounterId,
        Remarks: this.CreditForm.value.Remarks,
        MID: this.CreditForm.value.MID.toString(),
        MobileNo: this.CreditForm.value.Mobile,
      };

      this.service.createCreditCollection(payLoad).subscribe({
        next: (data) => {
          if (data.RespStatus === 'I') {
            const billNo = data.BillNo;
            const activeSearch = (this.searchForm.get('searchBillNo')?.value ?? '')
              .toString()
              .trim();
            const activeMid = this.CreditForm.value.MID?.toString();
            this.lastBillnumber = billNo;
            this.today = new Date();
            this.notification.success(data.RespMsg);
            this.cdr.detectChanges();
            this.printCreditCollection();
            this.Reset();

            this.isSubmitting = false;
            if (activeSearch) {
              this.getCreditCollection(activeSearch, activeMid);
            } else {
              this.loadAllCreditCollection();
            }
          } else {
            this.isSubmitting = false;
            this.notification.error(
              data?.RespMsg || 'Something went wrong please try again',
              'Credit Collection'
            );
          }
        },
        error: () => {
          this.isSubmitting = false;
          this.notification.error(
            'Something went wrong please try again',
            'Credit Collection'
          );
        },
      });
    } else {
      this.notification.error(
        'Something went wrong please try again',
        'Credit Collection'
      );
      this.CreditForm.markAllAsTouched();
    }
  }

  Reset() {
    this.CreditForm.reset({
      BillNo: '',
      Name: '',
      Mobile: '',
      Address: '',
      MID: '',
      TrnsMode: 'CS',
      RefNo: '',
      Amount: '',
      Remarks: '',
      UserId: this.userId,
      CounterId: this.CounterId,
    });
    this.totalAmount = 0;
    this.Balanace = 0;
    this.PaidMount = 0;
  }

  // onEdit(data: any) {
  //   this.totalAmount = data.Amount;
  //    const fullAddress = [data.Address1, data.Address2]
  //   .filter(Boolean) // removes null/undefined/empty values
  //   .join(', ');
  //   this.CreditForm.patchValue({
  //     Name: data.Name,
  //     Mobile: data.MobileNo,
  //     Address: fullAddress,
  //     Amount: data.Amount,
  //     TrnsMode: 'CS',
  //     RefNo: data.BillNo,
  //   });
  // }

  // cancellTheBill(billnumber: string) {
  //   this.cancelBillNumber = billnumber;
  //   this.openCancelRemarkDialog();
  // }

  // OnCancelSubmit() {
  //   const payLoad = {
  //     Type: 'Nadavaravu',
  //     BillNo: this.cancelBillNumber,
  //     CancelBy: this.userId,
  //     Remarks: this.cancellationReason,
  //   };
  //   this.service.cancellBill(payLoad).subscribe((data) => {});
  // }

  // openCancelRemarkDialog() {
  //   const remarkDialogRef = this.dialog.open(CancelBillRemarkComponent, {
  //     width: '400px',
  //     data: { reason: this.cancellationReason },
  //   });

  //   remarkDialogRef.afterClosed().subscribe((result) => {
  //     if (result) {
  //       this.cancellationReason = result;
  //       this.OnCancelSubmit();
  //     } else {
  //     }
  //   });
  // }

  printCreditCollection() {
    const layout = resolvePrinterLayout(this.printerLayOut);
    if (layout === 'thermal') {
      this.printThermlRecipt();
    } else {
      this.printReciept();
    }
  }

  printReciept() {
    const printContents = this.receiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(
      buildStandardReceiptDocument(printContents, {
        fontSize: '12pt',
        fontWeight: 'bold',
        absoluteDivs: true,
      })
    );
  }

  printThermlRecipt() {
    const printContents = this.thermalReceiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(buildThermalReceiptDocument(printContents));
  }

  duplicateBill(item: any) {
    this.duplicateBillData = item;
    const payLoad = {
      BillNo: item?.BillNo,
      Userid: this.userId,
      CounterId: this.CounterId,
      Type: 'CreditCollection',
    };

    this.service.duplicateCount(payLoad).subscribe({
      next: () => {
        this.cdr.detectChanges();
        this.printDuplicateCreditCollection();
      },
      error: () => {
        this.cdr.detectChanges();
        this.printDuplicateCreditCollection();
      },
    });
  }

  printDuplicateCreditCollection() {
    const layout = resolvePrinterLayout(this.printerLayOut);
    if (layout === 'thermal') {
      this.printDuplicateThermalCreditCollection();
    } else {
      this.printDuplicateStandardCreditCollection();
    }
  }

  private printDuplicateStandardCreditCollection() {
    const printContents = this.duplicateReceiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(
      buildStandardReceiptDocument(printContents, {
        fontSize: '12pt',
        fontWeight: 'bold',
        absoluteDivs: true,
      })
    );
  }

  private printDuplicateThermalCreditCollection() {
    const printContents = this.thermalDuplicateReceiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(buildThermalReceiptDocument(printContents));
  }

  getRowMobile(item: any): string {
    return String(
      item?.MobileNo ??
        item?.Mobile ??
        item?.mobileNo ??
        item?.mobile ??
        this.CreditForm.get('Mobile')?.value ??
        ''
    ).trim();
  }

  getRowMid(item: any): string {
    return String(item?.MID ?? item?.Mid ?? item?.mid ?? '').trim();
  }

  getRowTrnsModeRaw(item: any): string {
    return String(item?.TrnsMode ?? item?.Trnsmode ?? item?.trnsMode ?? item?.TrnMode ?? 'CS').trim();
  }
  getTransactionType(transmode: string): string {
    switch (transmode) {
      case 'ON':
        if (this.lang == 'en') {
          return 'ONLINE';
        } else {
          return 'ഓൺലൈൻ';
        }

      case 'CS':
        if (this.lang == 'en') {
          return 'CASH';
        } else {
          return 'ക്യാഷ്';
        }
      case 'MO':
        if (this.lang == 'en') {
          return 'MONEY ORDER';
        } else {
          return 'മണി ഓർഡർ';
        }
      case 'UP':
        if (this.lang == 'en') {
          return 'UPI';
        } else {
          return 'യുപിഐ';
        }

      case 'CH':
        if (this.lang == 'en') {
          return 'CHEQUE';
        } else {
          return 'ചെക്ക്';
        }
      case 'CR':
        if (this.lang == 'en') {
          return 'CREDIT';
        } else {
          return 'ക്രെഡിറ്റ്';
        }
      case 'DE':
        if (this.lang == 'en') {
          return 'DEBIT';
        } else {
          return 'ഡെബിറ്റ്';
        }
      default:
        return 'OTHERS';
    }
  }
  checkMobileRegistration() {
    const mobile = this.CreditForm.get('Mobile')?.value?.trim();
    if (!mobile) return;
    const payLoad = {
      Type: 'DevoteeNameStar',
      Code: mobile,
    };
    this.service.getMaster(payLoad).subscribe({
      next: (data: any) => {
        if (data && data.length > 0) {
          // Mobile registered, fill form
          const devotee = data[0];
          this.totalAmount = devotee.Due;
          this.PaidMount = devotee.Paid;
          if (this.totalAmount > this.PaidMount) {
            this.Balanace = this.totalAmount - this.PaidMount;
          } else {
            this.Balanace = this.PaidMount - this.totalAmount;
          }

          this.CreditForm.patchValue({
            Name: devotee.Name,

            // Address: [devotee.Address1, devotee.Address2, devotee.Address3]
            //   .filter(Boolean)
            //   .join(', '),
            MID: devotee.MID,
          });
          this.isRegistered = true;
          this.searchForm.patchValue(
            { searchBillNo: mobile },
            { emitEvent: false }
          );
          this.getCreditCollection(mobile, devotee.MID?.toString());
        } else {
          // Not registered
          this.isRegistered = false;
          this.CreditForm.patchValue({
            Name: '',
            Address: '',
            MID: '',
          });
          if (!this.searchForm.get('searchBillNo')?.value?.trim()) {
            this.loadAllCreditCollection();
          }

          // Warning toaster
          this.notification.warning(
            'Mobile number not registered. Please register first.',
            'Mobile Check'
          );
        }
      },
      error: (err) => {
        this.isRegistered = false;
        this.notification.error('Error checking mobile number', 'Mobile Check');
        console.error(err);
      },
    });
  }
  
  getDuetotal(mode: string): number {
    if (!this.allData || this.allData.length === 0) return 0;
    const targetMode = mode.toLowerCase();

    return this.allData
      .filter((item) => {
        if (targetMode === 'due') {
          return this.isDueRow(item);
        }
        return this.getRowTrnsMode(item) === targetMode;
      })
      .reduce((sum, item) => sum + (Number(item.Amount) || 0), 0);
  }
}
