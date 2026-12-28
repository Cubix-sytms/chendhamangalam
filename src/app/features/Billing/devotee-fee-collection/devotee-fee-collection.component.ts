import { NameTransliterationDirective } from '../../../shared/directives/name-transliteration.directive';
import {
  buildStandardReceiptDocument,
  buildThermalReceiptDocument,
  openPrintDocument,
  resolvePrinterLayout,
  resolveTempleAddress,
} from '../../../shared/utils/receipt-print.utils';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, ElementRef, inject, OnInit, ViewChild } from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatSelectModule } from '@angular/material/select';
import { FormControl } from '@angular/forms';
import { MasterService } from '../../../services/master/master.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { ReportService } from '../../Report/service/report.service';
import { catchError, map, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-devotee-fee-collection',
  standalone: true,
  imports: [
    MatIconModule,
    TranslateModule,
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatSelectModule,
      NameTransliterationDirective,
  ],
  templateUrl: './devotee-fee-collection.component.html',
  styleUrl: './devotee-fee-collection.component.css',
})
export class DevoteeFeeCollectionComponent implements OnInit {
  nameEntryLanguage: 'en' | 'ml' | 'hi' = 'ml';
  lang: string | null;
  toppings = new FormControl([]);
  feeCollctionForm: FormGroup;
  loginId: string | null;
  counterId: string | null;
  name: string | null;
  itemList: any[];
  formattedDate: any;
  lockTableLastbillNumber: number | null = null;
  billNumberFormatDate: string;
  generatedCurrentBillnumber: string;
  isSubmitting = false;
  DevoteemobileNumber: string;
  devoteeFeeeCollectiondetails: any[] = [];
  allFeeCollectionDetails: any[] = [];
  yearList: number[] = [];
  role: string | null;

  monthList: { Month: string }[] = [];
  monthString = '';
  toppingList: string[] = [
    'Jan',
    'Feb',
    'March',
    'April',
    'May',
    'June',
    'July',
    'Aug',
    'Sept',
    'Oct',
    'Nov',
    'Dec',
  ];
  today: Date;
  todayDate: any;
  templeName: string | null = '';
  templeAddress: string | null = '';
  printerLayOut: string | null;
  receiptMonthYear: string = '';
  CounterId: string | null = '';
  logo: string | null = '';
noDataFound: boolean = false;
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
    private ts: TranslateService,
    private masterService: MasterService,
    private reportService: ReportService,
    private fb: FormBuilder,
    private notification: NotificationService,
    private cdr: ChangeDetectorRef
  ) {
    this.lang = localStorage.getItem('Language');
    this.printerLayOut = localStorage.getItem('Printer');

    const userLang = navigator.language || 'en';
    const languageCode = userLang.split('-')[0];
    this.ts.setDefaultLang(languageCode);
    this.ts.use(this.lang || 'en');
    this.counterId = localStorage.getItem('counterId');
    this.templeName = localStorage.getItem('TempleName');
    this.templeAddress = localStorage.getItem('Address');
    this.loginId = localStorage.getItem('LoginId');
    this.name = localStorage.getItem('name');
    this.CounterId = localStorage.getItem('counterId');
    this.role = localStorage.getItem('Role');

    this.billNumberFormatDate = this.getCurrentDateMMYY();
    this.logo = this.masterService.getCachedLogo();
    this.masterService.syncLogo(this.destroyRef, (rawLogo) => {
      this.logo = rawLogo;
    });

    this.today = new Date();
    this.todayDate = this.getLocalIsoDate(this.today);
    this.formattedDate = this.todayDate;
    this.feeCollctionForm = this.fb.group({
      Mobile: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
      MemberId: ['', Validators.required],
      BillNo: [''],
      ItemType: ['', Validators.required],
      TransMode: ['CS', Validators.required],
      UserId: [this.loginId, Validators.required],
      CounterId: [this.counterId, Validators.required],
      Instano: [''],
      Instdate: [this.formattedDate],
      InstBank: [''],
      TranStatus: ['S'],
      fdate: [this.formattedDate, Validators.required],
      tdate: [this.formattedDate, Validators.required],
      Name: ['', Validators.required],
      Address: ['', Validators.required],
      Amount: ['', Validators.required],
      totalAmount: ['', Validators.required],
    })
  }
  generateYearList() {
    const currentYear = new Date().getFullYear();
    this.yearList = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);
  }

  getDevteeMasteItem() {
    const payLoad = {
      Type: 'SubscriptionItem',
      Code: '',
    };
    this.masterService.getMaster(payLoad).subscribe((data) => {
      this.itemList = data;
    });
  }

  formatDateToDDMMYYYY(dates: any): string {
    if (!dates) return '';
    const date = this.parseDateValue(dates);
    if (!date) return '';
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  }

  private parseDateValue(value: any): Date | null {
    if (!value) return null;
    if (value instanceof Date) {
      return isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
    }
    const trimmed = String(value).trim();
    if (!trimmed) return null;
    const ymdMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
    if (ymdMatch) {
      return new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
    }
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s.*)?$/);
    if (dmyMatch) {
      return new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    }
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  getMonthRangeLabel(fromVal: any, toVal: any): string {
    const start = this.parseDateValue(fromVal);
    const end = this.parseDateValue(toVal) || start;
    if (!start) return '';
    const endDate = end && end >= start ? end : start;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
    const totalMonths =
      (endDate.getFullYear() - start.getFullYear()) * 12 +
      (endDate.getMonth() - start.getMonth()) +
      1;

    if (totalMonths <= 1) {
      return monthNames[start.getMonth()];
    }
    if (totalMonths <= 4 && start.getFullYear() === endDate.getFullYear()) {
      const list: string[] = [];
      for (let m = start.getMonth(); m <= endDate.getMonth(); m++) {
        list.push(monthNames[m]);
      }
      return list.join(', ');
    }
    return `${monthNames[start.getMonth()]} - ${monthNames[endDate.getMonth()]}`;
  }

  getYearRangeLabel(fromVal: any, toVal: any): string {
    const start = this.parseDateValue(fromVal);
    const end = this.parseDateValue(toVal) || start;
    if (!start) return '';
    const endDate = end && end >= start ? end : start;
    const startYear = start.getFullYear();
    const endYear = endDate.getFullYear();
    return startYear === endYear ? String(startYear) : `${startYear} - ${endYear}`;
  }

  getSelectedReceiptMonth(): string {
    if (this.monthString) return this.monthString;
    return this.getMonthRangeLabel(
      this.feeCollctionForm.get('fdate')?.value,
      this.feeCollctionForm.get('tdate')?.value
    );
  }

  getSelectedReceiptYear(): string {
    return this.getYearRangeLabel(
      this.feeCollctionForm.get('fdate')?.value,
      this.feeCollctionForm.get('tdate')?.value
    );
  }

  getRowMonth(item: any): string {
    const explicit = item?.Month ?? item?.month;
    if (explicit !== undefined && explicit !== null && String(explicit).trim() !== '') {
      return String(explicit).trim();
    }
    const from = item?.Fdate ?? item?.FDate ?? item?.FromDate ?? item?.fromDate ?? item?.fdate;
    const to = item?.Tdate ?? item?.TDate ?? item?.ToDate ?? item?.toDate ?? item?.tdate;
    return this.getMonthRangeLabel(from, to) || '-';
  }

  getRowYear(item: any): string {
    const explicit = item?.Year ?? item?.year;
    if (
      explicit !== undefined &&
      explicit !== null &&
      String(explicit).trim() !== '' &&
      String(explicit).trim() !== '0'
    ) {
      return String(explicit).trim();
    }
    const from = item?.Fdate ?? item?.FDate ?? item?.FromDate ?? item?.fromDate ?? item?.fdate;
    const to = item?.Tdate ?? item?.TDate ?? item?.ToDate ?? item?.toDate ?? item?.tdate;
    return this.getYearRangeLabel(from, to) || '-';
  }
    ngOnInit(): void {
    this.getDevteeMasteItem();
    this.getBillNumberforFeecollection();
    this.loadAllFeeCollections();
    this.feeCollctionForm.get('ItemType')?.valueChanges.subscribe((value) => {
      this.onItemTypeChange(value);
    });

    this.feeCollctionForm.get('fdate')?.valueChanges.subscribe(() => {
      this.calculateTotalAmount();
    });

    this.feeCollctionForm.get('tdate')?.valueChanges.subscribe(() => {
      this.calculateTotalAmount();
    });
    this.feeCollctionForm.get('TransMode')?.valueChanges.subscribe(value => {
      const instBankCtrl = this.feeCollctionForm.get('InstBank');
      const instDateCtrl = this.feeCollctionForm.get('Instdate');
      if (value === 'CH') {
        instBankCtrl?.setValidators([]);
        instDateCtrl?.setValidators([]);
        if (!instDateCtrl?.value) {
          instDateCtrl?.setValue(this.formattedDate);
        }
      } else {
        instBankCtrl?.setValue('');
        instDateCtrl?.setValue(this.formattedDate);
        instBankCtrl?.clearValidators();
        instDateCtrl?.clearValidators();
      }
      instBankCtrl?.updateValueAndValidity();
      instDateCtrl?.updateValueAndValidity();
    });
  }

  updateVazhipadInfo(selectedMonths: string[]) {
    const vazhipadArray = this.feeCollctionForm.get(
      'vazhipadInfo'
    ) as FormArray;
    vazhipadArray.clear();

    selectedMonths.forEach((Month) => {
      vazhipadArray.push(this.fb.group({ Month }));
    });

    const totalAmount =
      selectedMonths.length *
      Number(this.feeCollctionForm.get('Amount')?.value);
    this.feeCollctionForm.patchValue({ totalAmount: totalAmount });
  }

  search() {
    const mobileNumber = this.feeCollctionForm.get('Mobile')?.value;
    if (mobileNumber?.invalid) {
      this.notification.showError(
        'Invalid mobile number please enter a valid mobile number'
      );
      return;
    }
    // console.log(mobileNumber)
    if (mobileNumber) {
      console.log('Searching for:', mobileNumber);
      const payload = {
        Type: 'MemberID',
        Code: mobileNumber,
      };
      this.masterService.getMaster(payload).subscribe({
        next: (data) => {
          if (data.length > 0) {
            this.feeCollctionForm.patchValue({
              MemberId: data[0].MID,
              Name: data[0].Name,
              Address: data[0].Address,
            });
          } else {
            this.notification.showError(
              'No member is found in the Mobile number please check'
            );
          }
        },
      });
    } else {
      console.log('Please enter a mobile number');
    }
  }

  private getCurrentDateMMYY(): string {
    const now = new Date();
    const month = ('0' + (now.getMonth() + 1)).slice(-2);
    const year = now.getFullYear().toString().slice(-2);
    return `${month}${year}`;
  }

  onItemTypeChange(value: any) {

    const selectedId = Number(value);

    const selectedItem = this.itemList.find(
      (item: any) => item.NM_Id === selectedId
    );

    if (!selectedItem) return;

    const amount = Number(selectedItem.Amount || 0);

    const category = selectedItem.NM_Category
      ?.toLowerCase()
      .replace(/\s/g, '')
      .trim();

    if (category === 'lifetime') {



      this.feeCollctionForm.patchValue({
        Amount: amount,
        totalAmount: amount
      });

      return;
    }
    this.feeCollctionForm.patchValue({
      Amount: amount
    });

    this.calculateTotalAmount();
  }


  onSubmit() {
    if (this.isSubmitting) return;

    if (!this.feeCollctionForm.valid) {
      this.feeCollctionForm.markAllAsTouched();
      this.notification.showError('Please fill all required fields!');
      return;
    }

    const formData = this.feeCollctionForm.value;
    const currentBillSeq = this.resolveCurrentBillSequence(formData.BillNo);
    const payLoad = {
      Memberid: formData.MemberId.toString(),
      BillNo: formData.BillNo || '',
      ItemType: formData.ItemType,
      Trnsmode: formData.TransMode,
      Userid: formData.UserId,
      CounterId: formData.CounterId,
      Instno: formData.Instano || '',
      Instdate: this.formatDateToDDMMYYYY(formData.Instdate || this.formattedDate),
      InstBank: formData.InstBank || '',
      TranStatus: formData.TranStatus,
      Fdate: this.formatDateToDDMMYYYY(formData.fdate),
      Tdate: this.formatDateToDDMMYYYY(formData.tdate),
      TotalAmt: formData.totalAmount,
      Amount: formData.Amount,
    };

    this.isSubmitting = true;
    this.masterService.addFeeCollection(payLoad).subscribe({
      next: (data: any) => {
        if (data?.RespStatus === 'I') {
          if (data?.BillNo) {
            this.feeCollctionForm.patchValue({ BillNo: data.BillNo });
          }

          const finalizeSuccess = () => {
            this.isSubmitting = false;
            this.cdr.detectChanges();
            this.printFeeCollection();
            this.notification.showSuccess(
              data?.RespMsg || 'Fee collection saved successfully'
            );
            if (this.DevoteemobileNumber?.trim()) {
              this.searchByDevoteeByMobileNumber();
            } else {
              this.loadAllFeeCollections();
            }
            this.Reset();
          };

          // Guard against sending NaN/null to UpdateBillNoFeeCollection when MaxBillnoFeeCollection returned null
          if (currentBillSeq !== null && currentBillSeq > 0) {
            const updatePayload = {
              Type: 'UpdateBillNoFeeCollection',
              Code: currentBillSeq + 1,
            };
            this.masterService.getMaster(updatePayload).subscribe({
              next: () => finalizeSuccess(),
              error: () => finalizeSuccess(),
            });
          } else {
            finalizeSuccess();
          }
        } else {
          this.isSubmitting = false;
          this.notification.showError(
            data?.RespMsg ||
              'Unable to save fee collection. Please try again later.'
          );
        }
      },
      error: (err) => {
        this.isSubmitting = false;
        this.notification.showError(
          err?.error?.RespMsg ||
            err?.message ||
            'Unable to save fee collection. Please try again later.'
        );
      },
    });
  }

  Reset() {
    this.today = new Date();
    this.todayDate = this.getLocalIsoDate(this.today);
    this.formattedDate = this.todayDate;
    this.billNumberFormatDate = this.getCurrentDateMMYY();
    this.feeCollctionForm.reset({
      Mobile: '',
      MemberId: '',
      BillNo: '',
      ItemType: '',
      TransMode: 'CS',
      UserId: this.loginId,
      CounterId: this.counterId,
      Instano: '',
      Instdate: this.formattedDate,
      InstBank: '',
      TranStatus: 'S',
      fdate: '',
      tdate: '',
      Name: '',
      Address: '',
      Amount: '',
      totalAmount: '',
    });
    this.getBillNumberforFeecollection();
  }

  private getLocalIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private extractNumericBillNo(data: any): number | null {
    const raw = Array.isArray(data) && data.length > 0 ? data[0]?.billno : null;
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return null;
    }
    const num = Number(raw);
    return Number.isInteger(num) && num > 0 ? num : null;
  }

  private resolveCurrentBillSequence(billNoValue: any): number | null {
    if (
      this.lockTableLastbillNumber !== null &&
      Number.isInteger(this.lockTableLastbillNumber) &&
      this.lockTableLastbillNumber > 0
    ) {
      return this.lockTableLastbillNumber;
    }
    const match = String(billNoValue || '').match(/^FC(\d+)\//i);
    if (!match) return null;
    const parsed = Number(match[1]);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  getBillNumberforFeecollection() {
    const payLoad = {
      Type: 'MaxBillnoFeeCollection',
      Code: '',
    };
    this.masterService.getMaster(payLoad).subscribe({
      next: (data) => {
        const billSeq = this.extractNumericBillNo(data);
        this.lockTableLastbillNumber = billSeq;
        if (billSeq !== null) {
          const billnumber =
            'FC' + billSeq.toString() + '/' + this.billNumberFormatDate;
          this.generatedCurrentBillnumber = billnumber;
          this.feeCollctionForm.patchValue({
            BillNo: billnumber,
          });
        }
      },
      error: () => {
        this.lockTableLastbillNumber = null;
      },
    });
  }

  prepareReceiptData() {
    let selectedMonths = this.toppings.value;
    const selectedYear = this.feeCollctionForm.get('Year')?.value;
    // If only one month is selected, convert it to array
    if (typeof selectedMonths === 'string') {
      selectedMonths = [selectedMonths];
    }
    if (selectedMonths && selectedMonths.length > 0 && selectedYear) {
      this.receiptMonthYear = selectedMonths
        .map((month: string) => `${month} ${selectedYear}`)
        .join(', ');
    } else {
      this.receiptMonthYear = 'No months selected';
    }
  }

  printFeeCollection() {
    const layout = resolvePrinterLayout(this.printerLayOut);
    if (layout === 'thermal') {
      this.printThermlRecipt();
    } else {
      this.printRecieptDotmetrix();
    }
  }

  printRecieptDotmetrix() {
    const printContents = this.receiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(
      buildStandardReceiptDocument(printContents, {
        fontSize: '12px',
        fontWeight: 'normal',
        absoluteDivs: false,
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
      Userid: this.loginId,
      CounterId: this.CounterId,
      Type: 'FeeCollection',
    };

    this.masterService.duplicateCount(payLoad).subscribe({
      next: () => {
        this.cdr.detectChanges();
        this.printDuplicateFeeCollection();
      },
      error: () => {
        this.cdr.detectChanges();
        this.printDuplicateFeeCollection();
      },
    });
  }

  printDuplicateFeeCollection() {
    const layout = resolvePrinterLayout(this.printerLayOut);
    if (layout === 'thermal') {
      this.printDuplicateThermalFeeCollection();
    } else {
      this.printDuplicateStandardFeeCollection();
    }
  }

  private printDuplicateStandardFeeCollection() {
    const printContents = this.duplicateReceiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(
      buildStandardReceiptDocument(printContents, {
        fontSize: '12px',
        fontWeight: 'normal',
        absoluteDivs: false,
      })
    );
  }

  private printDuplicateThermalFeeCollection() {
    const printContents = this.thermalDuplicateReceiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(buildThermalReceiptDocument(printContents));
  }

  formatRowBillDate(value: any): string {
    return this.formatDateToDDMMYYYY(value) || String(value ?? '');
  }

  getRowAddress(item: any): string {
    const direct = String(item?.Address ?? '').trim();
    if (direct) return direct;
    return [item?.Address1, item?.Address2].filter(Boolean).join(', ');
  }

  getRowItemName(item: any): string {
    if (!item) return '';
    return this.lang === 'ml'
      ? item.NM_RName || item.NM_Name || ''
      : item.NM_Name || item.NM_RName || '';
  }

  getRowTrnsMode(item: any): string {
    return String(item?.TrnMode ?? item?.TrnsMode ?? item?.Trnsmode ?? 'CS').trim();
  }

  getBillNumber() {
    const payLoad = {
      Type: 'MaxBillnoFeeCollection',
      Code: '',
    };
    this.masterService.getMaster(payLoad).subscribe((data) => {
      const billSeq = this.extractNumericBillNo(data);
      this.lockTableLastbillNumber = billSeq;
      if (billSeq !== null) {
        this.generatedCurrentBillnumber =
          'FC' + billSeq.toString() + '/' + this.billNumberFormatDate;
      }
    });
  }

loadAllFeeCollections() {
  const fromDate = '2000-01-01';
  const toDate = `${new Date().getFullYear() + 1}-12-31`;

  this.masterService
    .getMaster({ Type: 'DevoteeFeeCollect', Code: '' })
    .pipe(
      map((res) => (Array.isArray(res) ? res : [])),
      catchError(() => of([])),
      switchMap((rows) => {
        if (rows.length > 0) {
          return of(rows);
        }
        return this.reportService
          .getReport({ Type: 'FeeCollectRpt', FromDate: fromDate, ToDate: toDate })
          .pipe(
            map((rpt) => (Array.isArray(rpt) ? rpt : [])),
            catchError(() => of([]))
          );
      })
    )
    .subscribe((rows) => {
      this.allFeeCollectionDetails = rows;
      const searchValue = this.DevoteemobileNumber?.trim();
      if (!searchValue) {
        this.devoteeFeeeCollectiondetails = [...this.allFeeCollectionDetails];
        this.noDataFound = this.devoteeFeeeCollectiondetails.length === 0;
      } else {
        this.applyLocalFeeSearch(searchValue);
      }
    });
}

onSearchInputChange(value: string) {
  const searchValue = (value || '').trim();
  if (!searchValue) {
    if (this.allFeeCollectionDetails.length > 0) {
      this.devoteeFeeeCollectiondetails = [...this.allFeeCollectionDetails];
      this.noDataFound = false;
    } else {
      this.loadAllFeeCollections();
    }
    return;
  }
  if (this.allFeeCollectionDetails.length > 0) {
    this.applyLocalFeeSearch(searchValue);
  }
}

private applyLocalFeeSearch(searchValue: string) {
  const lower = searchValue.toLowerCase();
  this.devoteeFeeeCollectiondetails = this.allFeeCollectionDetails.filter((item) => {
    const mobile = String(
      item?.MobileNo ?? item?.mobile ?? item?.Mobile ?? ''
    ).toLowerCase();
    const billNo = String(item?.BillNo ?? '').toLowerCase();
    const name = String(item?.Name ?? '').toLowerCase();
    const itemName = String(item?.NM_Name ?? '').toLowerCase();
    return (
      mobile.includes(lower) ||
      billNo.includes(lower) ||
      name.includes(lower) ||
      itemName.includes(lower)
    );
  });
  this.noDataFound = this.devoteeFeeeCollectiondetails.length === 0;
}

searchByDevoteeByMobileNumber() {
  const searchValue = this.DevoteemobileNumber?.trim();
  if (!searchValue) {
    this.loadAllFeeCollections();
    return;
  }

  const payLoad = {
    Type: 'DevoteeFeeCollect',
    Code: searchValue,
  };

  this.masterService.getMaster(payLoad).subscribe({
    next: (data) => {
      if (Array.isArray(data) && data.length > 0) {
        this.devoteeFeeeCollectiondetails = data;
        this.noDataFound = false;
      } else if (this.allFeeCollectionDetails.length > 0) {
        this.applyLocalFeeSearch(searchValue);
      } else {
        this.devoteeFeeeCollectiondetails = [];
        this.noDataFound = true;
      }
    },
    error: () => {
      if (this.allFeeCollectionDetails.length > 0) {
        this.applyLocalFeeSearch(searchValue);
      } else {
        this.devoteeFeeeCollectiondetails = [];
        this.noDataFound = true;
      }
    },
  });
}


  getItemNameById(starId: number): string {
    if (!starId || !this.itemList) return '';
    const star = this.itemList.find((s) => s.NM_Id == starId);
    if (!star) return '';
    return this.lang == 'en' ? (star.NM_Name || star.NM_RName || '') : (star.NM_RName || star.NM_Name || '');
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

  resetSearch() {
  this.DevoteemobileNumber = '';
  this.noDataFound = false;
  this.loadAllFeeCollections();
}

 calculateTotalAmount() {
    const itemId = this.feeCollctionForm.get('ItemType')?.value;
    const amount = Number(this.feeCollctionForm.get('Amount')?.value || 0);
    const fromDate = this.feeCollctionForm.get('fdate')?.value;
    const toDate = this.feeCollctionForm.get('tdate')?.value;
    const selectedItem = this.itemList.find(
      (item: any) => item.NM_Id == itemId
    );

    if (!selectedItem) return;
    const category = selectedItem.NM_Category
      ?.toLowerCase()
      .replace(/\s/g, '')
      .trim();

    /* Lifetime */
    if (category === 'lifetime') {
      this.feeCollctionForm.patchValue({
        totalAmount: amount
      });
      return;
    }

    if (!fromDate || !toDate) return;
    const start = new Date(fromDate);
    const end = new Date(toDate);
    if (end < start) {
      this.feeCollctionForm.patchValue({
        totalAmount: amount
      });
      return;
    }

    let months =
      (end.getFullYear() - start.getFullYear()) * 12 +
      (end.getMonth() - start.getMonth());

    if (end.getDate() >= start.getDate()) {
      months += 1;
    }

    if (months <= 0) {
      months = 1;
    }

    /* Monthly */
    if (category === 'monthly') {
      const total = months * amount;
      this.feeCollctionForm.patchValue({
        totalAmount: total
      });
      return;
    }

    /* Yearly */
    if (category === 'yearly') {
      const years = Math.ceil(months / 12);
      const total = years * amount;
      this.feeCollctionForm.patchValue({
        totalAmount: total
      });
      return;
    }
  }
}
