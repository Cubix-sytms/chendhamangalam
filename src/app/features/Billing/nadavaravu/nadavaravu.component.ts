import { ItemMaster } from '../../../models/item-master.model';
import { ChangeDetectorRef, Component, DestroyRef, ElementRef, inject, OnInit, ViewChild } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MasterService } from '../../../services/master/master.service';
import { CommonModule } from '@angular/common';
import { ToastrService } from 'ngx-toastr';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { CancelBillRemarkComponent } from '../cancel-bill-remark/cancel-bill-remark.component';
import { TranslateService } from '@ngx-translate/core';
import { TranslateModule } from '@ngx-translate/core';
import { NumberToWordsPipe } from '../../../shared/pipe/number-to-words.pipe';
import { NameTransliterationDirective } from '../../../shared/directives/name-transliteration.directive';
import {
  buildStandardReceiptDocument,
  buildThermalReceiptDocument,
  openPrintDocument,
  resolvePrinterLayout,
  resolveTempleAddress,
} from '../../../shared/utils/receipt-print.utils';

@Component({
  selector: 'app-nadavaravu',
  standalone: true,
  imports: [
    MatIconModule,
    TranslateModule,
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
      NameTransliterationDirective,
  ],
  templateUrl: './nadavaravu.component.html',
  styleUrl: './nadavaravu.component.css',
  providers: [NumberToWordsPipe],
})
export class NadavaravuComponent implements OnInit {
  nameEntryLanguage: 'en' | 'ml' | 'hi' = 'ml';
  nadavaravForm: FormGroup;
  userId: string | null;
  role: string | null;
  CounterId: string | null;
  nakshatham: any[];
  itemMaster: ItemMaster[] = [];
  currentDate: string;
  theLastBillNo: string;
  nadavaravData: any[] = [];
  filteredData: any[] = [];
  searchForm: FormGroup;
  today: Date = new Date();
  cancellationReason: string;
  cancelBillNumber: string;
  nadavaravuDataPrint: any;
  templeName: string | null;
  templeAddress: string | null;
  logo: string | null;
  name: string | null;
  templeLogoUrl: string = '';
  starName: string;
  dupliacteBillData: any;
  itemName: string;
  lang: string | null;
  todayDate = new Date();
  duplicateBillFlag: boolean = false;
  printerLayOut: string | null;
  selectedAmount: number | null | undefined = null;
  imageUrls = window.location.origin + '/assets/images/temple-logo.jpeg';
  private destroyRef = inject(DestroyRef);

  @ViewChild('receiptTemplate') receiptTemplate?: ElementRef<HTMLElement>;
  @ViewChild('duplicateReceiptTemplate') duplicateReceiptTemplate?: ElementRef<HTMLElement>;
  @ViewChild('thermalReceiptTemplate') thermalReceiptTemplate?: ElementRef<HTMLElement>;
  @ViewChild('thermalDuplicateReceiptTemplate') thermalDuplicateReceiptTemplate?: ElementRef<HTMLElement>;

  get resolvedTempleAddress(): string {
    return resolveTempleAddress(this.templeAddress);
  }

  constructor(
    private fb: FormBuilder,
    private service: MasterService,
    private notification: ToastrService,
    private router: Router,
    private dialog: MatDialog,
    private ts: TranslateService,
    private cdr: ChangeDetectorRef
  ) {
    this.lang = localStorage.getItem('Language');
    this.printerLayOut = localStorage.getItem('Printer');
    const userLang = navigator.language || 'en';
    const languageCode = userLang.split('-')[0];
    this.ts.setDefaultLang(languageCode);
    this.ts.use(this.lang || 'en');
    this.userId = localStorage.getItem('LoginId');
    this.role = localStorage.getItem('Role');
    this.CounterId = localStorage.getItem('counterId');
    this.templeName = localStorage.getItem('TempleName');
    this.templeAddress = localStorage.getItem('Address');
    this.logo = this.service.getCachedLogo();
    this.name = localStorage.getItem('name');
    this.templeLogoUrl = this.service.formatLogoUrl(this.logo, 'assets/images/temple-logo.jpeg');
    this.service.syncLogo(
      this.destroyRef,
      (rawLogo, resolvedUrl) => {
        this.logo = rawLogo;
        this.templeLogoUrl = resolvedUrl;
      },
      'assets/images/temple-logo.jpeg'
    );
    this.nadavaravForm = this.fb.group({
      BillNo: [''],
      Name: ['', [Validators.required]],
      Star: [''],
      Address: [''],
      Description: [''],
      NMId: ['', [Validators.required]],
      Qty: ['1'],
      weight: [''],
      unit: [''],
      ItemValue: ['0'],
      ReceiptAmount: ['0'],
      Remarks: [''],
      TrnsMode: ['CS'],
      UserId: [this.userId],
      CounterId: [this.CounterId],
    });
  }

  ngOnInit() {
    this.searchForm = this.fb.group({
      searchDate: [''],
      searchBillNO: [''],
    });
    this.currentDate = this.getCurrentDateMMYY();
    // this.getBillNumber();
    this.getStar();
    this.getNadavaravuItem();
    this.setupConditionalValidationForItemValue();
    this.getNadavaravuData();
    // console.log(this.lang)
  }

  setupConditionalValidationForItemValue() {
    this.nadavaravForm
      .get('ItemValue')
      ?.valueChanges.subscribe((value: any) => {
        if (value) {
          this.nadavaravForm.get('weight')?.setValidators(Validators.required);
          this.nadavaravForm.get('unit')?.setValidators(Validators.required);
        } else {
          this.nadavaravForm.get('weight')?.clearValidators();
          this.nadavaravForm.get('unit')?.clearValidators();
        }
        this.nadavaravForm.get('weight')?.updateValueAndValidity();
        this.nadavaravForm.get('unit')?.updateValueAndValidity();
      });
  }

  onSubmit() {
    this.duplicateBillFlag = false;
    if (this.nadavaravForm.invalid) {
      this.notification.error(
        'Please fill the form before saving.',
        'Nadavarav'
      );
      this.markAllFieldsAsTouched();
      return;
    }

    const starId = this.nadavaravForm.get('Star')?.value;
    const starName = this.getStarNameById(starId);
    this.starName = this.getStarNameById(starId);

    const itemName = this.getItemById(this.nadavaravForm.value?.NMId);
    this.itemName = itemName;
    const formData = this.nadavaravForm.value;
    formData.Star = starName;

    const payLoad = {
      BillNo: '',
      Name: this.nadavaravForm.value?.Name,
      Star: starId,
      Address: this.nadavaravForm.value?.Address,
      Description: this.nadavaravForm.value?.Description,
      NMId: this.nadavaravForm.value?.NMId,
      Qty: this.nadavaravForm.value?.Qty,
      weight: this.nadavaravForm.value?.weight,
      unit: this.nadavaravForm.value?.unit,
      ItemValue: this.nadavaravForm.value?.ItemValue,
      ReceiptAmount: this.nadavaravForm.value?.ReceiptAmount,
      Remarks: this.nadavaravForm.value?.Remarks,
      TrnsMode: this.nadavaravForm.value?.TrnsMode,
      UserId: this.nadavaravForm.value?.UserId,
      CounterId: this.nadavaravForm.value?.CounterId,
    };
    this.service.nadavaravBooking(payLoad).subscribe({
      next: (data: any) => {
        if (data.RespStatus == 'I') {
          const billNo = data.BillNo;
          this.theLastBillNo = billNo;
          this.todayDate = new Date();
          this.notification.success(data.RespMsg);
          this.cdr.detectChanges();
          this.printNadavaravuData();
          this.resetForm();
          this.getNadavaravuData();
        }
      },
      error: (error: any) => {},
    });
  }

  markAllFieldsAsTouched() {
    Object.keys(this.nadavaravForm.controls).forEach((field) => {
      const control = this.nadavaravForm.get(field);
      control?.markAsTouched({ onlySelf: true });
    });
  }

  resetForm() {
    this.nadavaravForm.reset({
      BillNo: '',
      Name: '',
      Star: '',
      Address: '',
      Description: '',
      NMId: '',
      Qty: '1',
      weight: '',
      unit: '',
      ItemValue: '0',
      ReceiptAmount: '0',
      Remarks: '',
      TrnsMode: 'CS',
      UserId: this.userId,
      CounterId: this.CounterId,
    });
    // this.getBillNumber();
    this.duplicateBillFlag = false;
  }

  getStar() {
    const payLoad = { Type: 'ListStar', Code: '' };
    this.service.getStarData(payLoad).subscribe((res: any) => {
      this.nakshatham = res;
      // console.log(this.nakshatham);
    });
  }

  getNadavaravuItem() {
    const payLoad = {
      Type: 'NadavaravuItem',
      Code: '',
    };

    this.service.getItemMaster(payLoad).subscribe({
      next: (data: any) => {
        // console.log(data, 'bbbbbbbbbbbbbbbbbb');
        this.itemMaster = data;
        // console.log( this.itemMaster,"item master -data")
      },
    });
  }
  onItemSelected(event: Event) {
    const target = event.target as HTMLSelectElement;

    if (!target || !target.value) {
      // this.selectedAmount = null;
      // this.nadavaravForm.patchValue({ ReceiptAmount: null });
      return;
    }

    const selectedId = Number(target.value);
    const selectedItem = this.itemMaster.find(
      (item) => Number(item.NM_Id) === selectedId
    );

    if (selectedItem?.Amount !== undefined) {
      // this.selectedAmount = selectedItem.Amount;
      this.nadavaravForm.patchValue({ ReceiptAmount: selectedItem.Amount });
    } else {
      // this.selectedAmount = null;
      this.nadavaravForm.patchValue({ ReceiptAmount: '' });
    }
  }

  // getBillNumber() {
  //   const payLoad = {
  //     Type: 'MaxBillnoNadavaravu',
  //     code: '',
  //   };
  //   this.service.getNadavaravBillNumber(payLoad).subscribe({
  //     next: (data:any) => {
  //       this.lastBillnumber = data[0].billno;
  //       this.nadavaravForm.patchValue({
  //         BillNo: this.theLastBillNo,
  //       });
  //     },
  //   });
  // }

  private getCurrentDateMMYY(): string {
    const now = new Date();
    const month = ('0' + (now.getMonth() + 1)).slice(-2);
    const year = now.getFullYear().toString().slice(-2);
    return `${month}${year}`;
  }

  getNadavaravuData() {
    const payLoad = { Type: 'NadavaravuBooking', Code: '' };
    this.service.getNadavaravBooking(payLoad).subscribe((data: any) => {
      this.nadavaravData = data;
      this.filteredData = this.nadavaravData;
    });
  }

  onSearch(): void {
    const searchBillNo = this.searchForm
      .get('searchBillNO')
      ?.value?.trim()
      .toLowerCase();
    if (!searchBillNo) {
      this.filteredData = this.nadavaravData;
      return;
    }

    this.filteredData = this.nadavaravData.filter((row) =>
      row.BillNo?.toLowerCase().includes(searchBillNo)
    );

    if (this.filteredData.length === 0) {
      // console.log('No records found for the entered bill number.');
    }
  }

  goBack() {
    this.router.navigate(['dashboard']);
  }

  openCancelRemarkDialog() {
    const remarkDialogRef = this.dialog.open(CancelBillRemarkComponent, {
      width: '400px',
      data: { reason: this.cancellationReason },
    });

    remarkDialogRef.afterClosed().subscribe((result: any) => {
      if (result) {
        this.cancellationReason = result;
        this.OnCancelSubmit();
      } else {
        // console.log('Dialog was closed without submitting the reason.');
      }
    });
  }

  cancellTheBill(billnumber: string) {
    this.cancelBillNumber = billnumber;
    this.openCancelRemarkDialog();
  }

  OnCancelSubmit() {
    this.cancellationReason;

    const payLoad = {
      Type: 'Nadavaravu',
      BillNo: this.cancelBillNumber,
      CancelBy: this.userId,
      Remarks: this.cancellationReason,
    };
    this.service.cancellBill(payLoad).subscribe({
      next: (data: any) => {
        if (data.RespStatus === 'U') {
          if (this.dialog) {
          }
          this.getNadavaravuData();
          this.notification.success('Successfully cancelled the Bill');
        }
      },
      error: (err: any) => {
        console.log(err);
        this.notification.error(err);
      },
    });
  }

  duplicateBill(item: any) {
    this.duplicateBillFlag = true;

    this.dupliacteBillData = item;
    const payLoad = {
      BillNo: item.BillNo,
      Userid: this.userId,
      CounterId: this.CounterId,
      Type: 'Nadavaravu',
    };

    this.service.duplicateCount(payLoad).subscribe({
      next: () => {
        this.cdr.detectChanges();
        this.printDuplicateNadavaravu();
      },
      error: () => {
        this.cdr.detectChanges();
        this.printDuplicateNadavaravu();
      },
    });
  }

  printDuplicateNadavaravu() {
    const layout = resolvePrinterLayout(this.printerLayOut);
    if (layout === 'thermal') {
      this.printDuplicatethermalNadavaravuData();
    } else {
      this.printDuplicateNadavaravuData();
    }
  }

  printNadavaravuData() {
    const layout = resolvePrinterLayout(this.printerLayOut);
    if (layout === 'thermal') {
      this.printthermalNadavaravuRecipt();
    } else {
      this.printNadavaravuRecipt();
    }
  }

  printNadavaravuRecipt() {
    const printContents = this.receiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(
      buildStandardReceiptDocument(printContents, {
        fontSize: '12px',
        fontWeight: 'bold',
        absoluteDivs: true,
      })
    );
  }

  printthermalNadavaravuRecipt() {
    const printContents = this.thermalReceiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(buildThermalReceiptDocument(printContents));
  }

  printDuplicateNadavaravuData() {
    const printContents = this.duplicateReceiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(
      buildStandardReceiptDocument(printContents, {
        fontSize: '12px',
        fontWeight: 'bold',
        absoluteDivs: true,
        centerSheet: true,
      })
    );
  }

  printDuplicatethermalNadavaravuData() {
    const printContents = this.thermalDuplicateReceiptTemplate?.nativeElement?.innerHTML;
    if (!printContents) {
      console.error('No content found to print!');
      return;
    }

    openPrintDocument(buildThermalReceiptDocument(printContents));
  }
  getTransactionType(transmode: string): string {
    switch (transmode) {
      case 'ON':
        return 'ONLINE';
      case 'CS':
        return 'CASH';
      case 'MO':
        return 'MONEY ORDER';
      case 'UP':
        return 'UPI';
      case 'CH':
        return 'CHEQUE';
      case 'CR':
        return 'CREDIT';
      case 'DE':
        return 'DEBIT';

      default:
        return 'OTHERS';
    }
  }

  getStarNameById(starId: number): string {
    if (!starId || !this.nakshatham) return '';
    const star = this.nakshatham.find((s) => s.id == starId);
    if (!star) return '';
    return this.lang === 'ml'
      ? star.SM_Name || star.SM_NameEng || ''
      : star.SM_NameEng || star.SM_Name || '';
  }

  getItemById(itemid: any): string {
    if (!itemid || !this.itemMaster) return '';
    const item = this.itemMaster.find((s) => s.NM_Id == itemid);
    if (!item) return '';
    return this.lang === 'ml'
      ? item.NM_RName || item.NM_Name || ''
      : item.NM_Name || item.NM_RName || '';
  }
}
