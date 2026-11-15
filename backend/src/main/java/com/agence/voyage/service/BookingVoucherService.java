package com.agence.voyage.service;
import com.agence.voyage.config.BookingModuleProperties;
import com.agence.voyage.dto.*;
import com.agence.voyage.entity.BookingStatus;
import com.agence.voyage.entity.PaymentMethod;
import com.agence.voyage.entity.PaymentStatus;
import com.agence.voyage.exception.*;
import com.google.zxing.*;
import com.google.zxing.qrcode.QRCodeWriter;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.*;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import javax.imageio.ImageIO;
import java.awt.Color;
import java.io.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.awt.image.BufferedImage;
import java.text.NumberFormat;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Voucher PDF remis au client : bandeau Atlas Voyage (logo), voyageur, réservation, détail du séjour ou des
 * prestations, récapitulatif de règlement, QR code signé à présenter à l'arrivée et conditions.
 */
@Service
public class BookingVoucherService {
 private static final Color NAVY=new Color(0x0B,0x2E,0x6B),AMBER=new Color(0xFF,0xBD,0x00),INK=new Color(0x0F,0x1B,0x3D),
  MUTED=new Color(0x66,0x70,0x85),LINE=new Color(0xE3,0xE8,0xF0),SOFT=new Color(0xF7,0xF9,0xFC),SOFT_AMBER=new Color(0xFF,0xF3,0xCF);
 private static final float W=PDRectangle.A4.getWidth(),H=PDRectangle.A4.getHeight(),M=40;
 private static final Locale FR=Locale.FRANCE;
 private static final DateTimeFormatter DAY=DateTimeFormatter.ofPattern("EEE d MMM yyyy",FR),STAMP=DateTimeFormatter.ofPattern("d MMM yyyy 'à' HH:mm",FR);
 private static final Map<String,String> STATUS=Map.of("PENDING","En attente","CONFIRMED","Confirmée","COMPLETED","Terminée","CANCELLED","Annulée","EXPIRED","Expirée");
 private static final Map<String,String> PAYMENT=Map.of("PENDING","En attente","PROCESSING","En cours","PAID","Payé","FAILED","Échoué","CANCELLED","Annulé","REFUNDED","Remboursé","PARTIALLY_REFUNDED","Partiellement remboursé");

 private final BookingModuleProperties properties;
 private byte[] logo;
 public BookingVoucherService(BookingModuleProperties properties){this.properties=properties;}

 public String token(String reference){
  try{
   Mac mac=Mac.getInstance("HmacSHA256");mac.init(new SecretKeySpec(properties.voucher().secret().getBytes(StandardCharsets.UTF_8),"HmacSHA256"));
   return Base64.getUrlEncoder().withoutPadding().encodeToString(Arrays.copyOf(mac.doFinal(reference.getBytes(StandardCharsets.UTF_8)),16));
  }catch(Exception e){throw new IllegalStateException("Signature du voucher impossible",e);}
 }

 public byte[] generate(BookingResponse b){
  if(!b.voucherAvailable())throw new BusinessException(ErrorCode.INVALID_BOOKING_STATE,HttpStatus.CONFLICT,"Le voucher est disponible uniquement pour une réservation confirmée ou terminée");
  try(PDDocument doc=new PDDocument();ByteArrayOutputStream out=new ByteArrayOutputStream()){
   new Writer(doc,b).write();
   doc.save(out);return out.toByteArray();
  }catch(BusinessException e){throw e;}
  catch(Exception e){throw new IllegalStateException("Génération du voucher impossible",e);}
 }

 private byte[] logo(){
  if(logo==null){
   try(InputStream in=getClass().getResourceAsStream("/branding/atlas-logo.png")){logo=in==null?new byte[0]:in.readAllBytes();}
   catch(IOException e){logo=new byte[0];}
  }
  return logo;
 }

 /** Mise en page d'un voucher (une instance par document). */
 private final class Writer {
  private final PDDocument doc;private final BookingResponse b;
  private final PDFont regular=new PDType1Font(Standard14Fonts.FontName.HELVETICA),bold=new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
  private PDPageContentStream cs;private float y;private int pages;
  Writer(PDDocument doc,BookingResponse b){this.doc=doc;this.b=b;}

  void write()throws IOException,WriterException{
   newPage(true);
   infoCards();
   section(b.items().stream().anyMatch(i->i.checkInDate()!=null)?"DÉTAIL DU SÉJOUR":"DÉTAIL DE LA RÉSERVATION");
   itemsTable();
   summary();
   if(b.notes()!=null&&!b.notes().isBlank())note("Votre demande",b.notes());
   qrAndConditions();
   cs.close();
  }

  /* ---------------------------------------------------------------- pages */
  private void newPage(boolean first)throws IOException{
   if(cs!=null){footer();cs.close();}
   PDPage page=new PDPage(PDRectangle.A4);doc.addPage(page);pages++;
   cs=new PDPageContentStream(doc,page);
   float band=first?104:58;
   fill(NAVY,0,H-band,W,band);fill(AMBER,0,H-band-4,W,4);
   byte[] bytes=logo();
   if(bytes.length>0){
    BufferedImage img=ImageIO.read(new ByteArrayInputStream(bytes));
    PDImageXObject x=LosslessFactory.createFromImage(doc,img);
    float lw=first?180:120,lh=lw*img.getHeight()/img.getWidth();
    cs.drawImage(x,M-12,H-band/2-lh/2,lw,lh);
   }else text(bold,18,Color.WHITE,M,H-band/2-6,"Atlas Voyage");
   if(first){
    right(bold,15,Color.WHITE,W-M,H-40,"VOUCHER DE RÉSERVATION");
    right(bold,13,AMBER,W-M,H-60,b.reference());
    String status=STATUS.getOrDefault(String.valueOf(b.status()),String.valueOf(b.status()));
    float sw=bold.getStringWidth(clean(status,bold))/1000*8.5f+16;
    fill(b.status()==BookingStatus.CONFIRMED||b.status()==BookingStatus.COMPLETED?new Color(0x1F,0x9D,0x6B):new Color(0x8A,0x9B,0xB8),W-M-sw,H-88,sw,15);
    text(bold,8.5f,Color.WHITE,W-M-sw+8,H-83.5f,status);
   }else right(bold,11,Color.WHITE,W-M,H-34,"Voucher "+b.reference()+" (suite)");
   y=H-band-26;
  }
  private void ensure(float needed)throws IOException{if(y-needed<70)newPage(false);}
  private void footer()throws IOException{
   line(LINE,M,52,W-M,52);
   text(regular,8,MUTED,M,38,"Atlas Voyage · Votre agence de voyages au Maroc · Montants en MAD, toutes taxes comprises.");
   right(regular,8,MUTED,W-M,38,"Édité le "+STAMP.format(LocalDateTime.now(ZoneId.of("Africa/Casablanca")))+" · page "+pages);
  }

  /* ---------------------------------------------------------------- blocs */
  private void infoCards()throws IOException{
   float gap=14,cw=(W-2*M-gap)/2,ch=96,top=y;
   card(M,top,cw,ch,"VOYAGEUR",List.of(
    new Line(bold,12,INK,b.clientName()),
    new Line(regular,9.5f,INK,b.clientEmail()),
    new Line(regular,9.5f,INK,b.contactPhone()==null?null:"Tél. "+b.contactPhone())));
   card(M+cw+gap,top,cw,ch,"RÉSERVATION",List.of(
    new Line(regular,9.5f,INK,"Réservée le "+stamp(b.createdAt())),
    new Line(regular,9.5f,INK,b.confirmedAt()==null?null:"Confirmée le "+stamp(b.confirmedAt())),
    new Line(regular,9.5f,INK,"Règlement : "+method(b.paymentMethod())),
    new Line(bold,9.5f,INK,"Paiement : "+PAYMENT.getOrDefault(String.valueOf(b.paymentStatus()),String.valueOf(b.paymentStatus())))));
   y=top-ch-22;
  }
  private void section(String title)throws IOException{ensure(40);text(bold,9,NAVY,M,y,title);y-=10;}

  private void itemsTable()throws IOException{
   float c1=M+10,c2=M+268,cRight=W-M-10,tw=W-2*M;
   tableHeader(c1,c2,cRight,tw);
   boolean zebra=false;
   for(BookingItemResponse i:b.items()){
    if(i.parentItemId()!=null)continue;
    List<String> title=wrap(i.title(),bold,10,c2-c1-14);
    List<String> details=new ArrayList<>();List<String> dates=new ArrayList<>();
    if(i.checkInDate()!=null){
     details.add(plural(i.rooms(),"chambre")+" · "+guests(i.adults(),i.children()));
     if(i.roomTypeName()!=null&&!i.title().contains(i.roomTypeName()))details.add(i.roomTypeName());
     dates.add("Arrivée  "+DAY.format(i.checkInDate()));dates.add("Départ   "+DAY.format(i.checkOutDate()));dates.add(plural(i.nights(),"nuit"));
    }else{
     if("FLIGHT".equals(i.offerType())){
      // Vol : passagers nommés, horaires de départ et d’arrivée
      details.add(plural(i.quantity(),"passager"));
      List<String> names=passengerNames(i.travelCriteria());
      for(String n:names)details.add("•  "+n);
      if(i.serviceStartAt()!=null)dates.add("Départ  "+STAMP.format(i.serviceStartAt()));
      if(i.serviceEndAt()!=null)dates.add("Arrivée "+STAMP.format(i.serviceEndAt()));
     }else if("EXCURSION".equals(i.offerType())){
      ExcursionFares.Party p=ExcursionFares.party(i.travelCriteria());
      details.add(plural(p.adults(),"adulte")+(p.children()>0?" · "+plural(p.children(),"enfant"):""));
      if(i.serviceStartAt()!=null)dates.add("Départ  "+STAMP.format(i.serviceStartAt()));
      if(i.serviceEndAt()!=null)dates.add("Retour  "+STAMP.format(i.serviceEndAt()));
     }else if("TAXI_TRANSFER".equals(i.offerType())){
      // Transfert : trajet, passagers, véhicules, vol, horaires aller et retour
      Map<String,String> c=transferFields(i.travelCriteria());
      details.add(plural(Integer.valueOf(c.getOrDefault("passengers","1")),"passager")+" · "+plural(i.quantity(),"véhicule"));
      if(c.containsKey("from")||c.containsKey("to"))details.add(c.getOrDefault("from","?")+" → "+c.getOrDefault("to","?"));
      if(c.containsKey("flightNumber"))details.add("Vol : "+c.get("flightNumber"));
      boolean round="round".equals(c.get("trip"));
      if(i.serviceStartAt()!=null)dates.add("Aller   "+STAMP.format(i.serviceStartAt()));
      if(round&&c.containsKey("return"))dates.add("Retour  "+c.get("return"));
     }else if("CAR".equals(i.offerType())){
      // Location : véhicules, conducteur, lieux et horaires de prise en charge / restitution, jours facturés
      Map<String,String> c=rentalFields(i.travelCriteria());
      details.add(plural(i.quantity(),"véhicule")+" · "+plural(CarFleet.days(i.serviceStartAt(),i.serviceEndAt()),"jour"));
      if(c.containsKey("driverName"))details.add("Conducteur : "+c.get("driverName")+(c.containsKey("driverAge")?" ("+c.get("driverAge")+" ans)":""));
      else if(c.containsKey("driverAge"))details.add("Conducteur : "+c.get("driverAge")+" ans");
      if(c.containsKey("pickup"))details.add("Prise en charge : "+c.get("pickup"));
      details.add("Restitution : "+c.getOrDefault("dropoff",c.getOrDefault("pickup","même lieu")));
      if(i.serviceStartAt()!=null)dates.add("Prise   "+STAMP.format(i.serviceStartAt()));
      if(i.serviceEndAt()!=null)dates.add("Retour  "+STAMP.format(i.serviceEndAt()));
     }else{
      details.add(("EXCURSION".equals(i.offerType())?"Participants : ":"Quantité : ")+i.quantity());
      if(i.serviceStartAt()!=null)dates.add("Du "+STAMP.format(i.serviceStartAt()));
      if(i.serviceEndAt()!=null)dates.add("au "+STAMP.format(i.serviceEndAt()));
     }
    }
    float rowH=Math.max(title.size()*13+details.size()*11.5f,dates.size()*12)+18;
    if(y-rowH<70){newPage(false);tableHeader(c1,c2,cRight,tw);zebra=false;}
    if(zebra)fill(SOFT,M,y-rowH,tw,rowH);
    zebra=!zebra;
    float ty=y-15;
    for(String t:title){text(bold,10,INK,c1,ty,t);ty-=13;}
    for(String d:details){text(regular,8.5f,MUTED,c1,ty,d);ty-=11.5f;}
    float dy=y-15;
    for(int k=0;k<dates.size();k++){boolean last=k==dates.size()-1&&i.checkInDate()!=null;text(regular,9,last?MUTED:INK,c2,dy,dates.get(k));dy-=12;}
    right(bold,10,INK,cRight,y-15,money(i.lineTotal()));
    y-=rowH;line(LINE,M,y,W-M,y);
   }
   y-=18;
  }
  private void tableHeader(float c1,float c2,float cRight,float tw)throws IOException{
   fill(NAVY,M,y-22,tw,22);
   text(bold,8.5f,Color.WHITE,c1,y-14.5f,"PRESTATION");text(bold,8.5f,Color.WHITE,c2,y-14.5f,"DATES");right(bold,8.5f,Color.WHITE,cRight,y-14.5f,"MONTANT TTC");
   y-=22;
  }

  private void summary()throws IOException{
   ensure(110);
   float bw=230,bx=W-M-bw,top=y;
   List<String[]> rows=new ArrayList<>();
   rows.add(new String[]{"Sous-total TTC",money(b.subtotal())});
   if(b.packDiscount()!=null&&b.packDiscount().signum()>0)rows.add(new String[]{"Remise pack (offerte par Atlas Voyage)","- "+money(b.packDiscount())});
   if(b.discount()!=null&&b.discount().signum()>0)rows.add(new String[]{"Remise"+(b.promoCode()==null?"":" "+b.promoCode()),"- "+money(b.discount())});
   float bh=rows.size()*16+40;
   stroke(LINE,bx,top-bh,bw,bh);
   float ty=top-17;
   for(String[] r:rows){text(regular,9.5f,INK,bx+12,ty,r[0]);right(regular,9.5f,INK,bx+bw-12,ty,r[1]);ty-=16;}
   line(NAVY,bx+12,ty+4,bx+bw-12,ty+4);
   text(bold,12.5f,NAVY,bx+12,ty-12,"Total TTC");right(bold,12.5f,NAVY,bx+bw-12,ty-12,money(b.total()));
   // Encadré de règlement à gauche
   float lw=W-2*M-bw-16;
   boolean paid=b.paymentStatus()==PaymentStatus.PAID;
   boolean onArrival=(b.paymentMethod()==PaymentMethod.PAY_ON_ARRIVAL||b.paymentMethod()==PaymentMethod.CASH_ON_ARRIVAL)&&!paid;
   fill(paid?new Color(0xE3,0xF6,0xEC):SOFT_AMBER,M,top-bh,lw,bh);
   text(bold,9,paid?new Color(0x08,0x73,0x53):new Color(0x7A,0x4F,0x00),M+12,top-18,paid?"RÈGLEMENT REÇU":onArrival?"À RÉGLER À L'ARRIVÉE":"RÈGLEMENT");
   text(bold,13,INK,M+12,top-36,paid?money(b.total())+" payés":onArrival?money(b.total()):PAYMENT.getOrDefault(String.valueOf(b.paymentStatus()),""));
   text(regular,8.5f,MUTED,M+12,top-52,onArrival?"Présentez ce voucher à l'établissement, qui encaissera le montant.":"Mode de règlement : "+method(b.paymentMethod())+".");
   y=top-bh-20;
  }

  private void note(String title,String body)throws IOException{
   List<String> lines=wrap(body,regular,9.5f,W-2*M-28);
   float h=lines.size()*12+28;ensure(h+10);
   fill(SOFT,M,y-h,W-2*M,h);fill(AMBER,M,y-h,3,h);
   text(bold,9,INK,M+14,y-16,title);
   float ty=y-30;for(String l:lines){text(regular,9.5f,INK,M+14,ty,l);ty-=12;}
   y-=h+16;
  }

  private void qrAndConditions()throws IOException,WriterException{
   ensure(130);
   String code=token(b.reference());
   var matrix=new QRCodeWriter().encode("ATLAS|"+b.reference()+"|"+code,BarcodeFormat.QR_CODE,240,240);
   BufferedImage qr=new BufferedImage(240,240,BufferedImage.TYPE_INT_RGB);
   for(int x=0;x<240;x++)for(int yy=0;yy<240;yy++)qr.setRGB(x,yy,matrix.get(x,yy)?0xff0b2e6b:0xffffffff);
   float size=104,top=y;
   stroke(LINE,M,top-size-12,size+12,size+12);
   cs.drawImage(LosslessFactory.createFromImage(doc,qr),M+6,top-size-6,size,size);
   float tx=M+size+30,tw=W-M-tx;
   text(bold,10.5f,INK,tx,top-14,"Présentez ce code à votre arrivée");
   text(regular,9,MUTED,tx,top-28,"Code de vérification : "+code);
   float ty=top-48;
   for(String c:List.of(
     b.cancellationHours()<0?"Réservation non annulable (conditions de l'offre).":"Annulation gratuite jusqu'à "+b.cancellationHours()+" h avant le début du service, depuis votre espace client.",
     "Munissez-vous d'une pièce d'identité au nom du voyageur principal.",
     "Mode démonstration : les paiements en ligne sont simulés, sans débit réel.")){
    for(String l:wrap("•  "+c,regular,8.5f,tw)){text(regular,8.5f,INK,tx,ty,l);ty-=11;}
    ty-=3;
   }
   y=Math.min(top-size-24,ty-10);
   footer();
  }

  /* ---------------------------------------------------------------- primitives */
  private record Line(PDFont font,float size,Color color,String value){}
  private void card(float x,float top,float w,float h,String title,List<Line> lines)throws IOException{
   fill(SOFT,x,top-h,w,h);stroke(LINE,x,top-h,w,h);
   text(bold,8,MUTED,x+12,top-16,title);
   float ty=top-32;
   for(Line l:lines){if(l.value()==null||l.value().isBlank())continue;for(String s:wrap(l.value(),l.font(),l.size(),w-24)){text(l.font(),l.size(),l.color(),x+12,ty,s);ty-=l.size()+4;}}
  }
  private void fill(Color c,float x,float y0,float w,float h)throws IOException{cs.setNonStrokingColor(c);cs.addRect(x,y0,w,h);cs.fill();}
  private void stroke(Color c,float x,float y0,float w,float h)throws IOException{cs.setStrokingColor(c);cs.setLineWidth(.8f);cs.addRect(x,y0,w,h);cs.stroke();}
  private void line(Color c,float x1,float y1,float x2,float y2)throws IOException{cs.setStrokingColor(c);cs.setLineWidth(.8f);cs.moveTo(x1,y1);cs.lineTo(x2,y2);cs.stroke();}
  private void text(PDFont f,float size,Color c,float x,float y0,String s)throws IOException{
   if(s==null)return;cs.beginText();cs.setFont(f,size);cs.setNonStrokingColor(c);cs.newLineAtOffset(x,y0);cs.showText(clean(s,f));cs.endText();
  }
  private void right(PDFont f,float size,Color c,float x,float y0,String s)throws IOException{
   if(s==null)return;String v=clean(s,f);text(f,size,c,x-f.getStringWidth(v)/1000*size,y0,v);
  }
  private List<String> wrap(String s,PDFont f,float size,float width)throws IOException{
   List<String> out=new ArrayList<>();if(s==null)return out;
   for(String para:s.split("\\R")){
    StringBuilder cur=new StringBuilder();
    for(String word:para.split(" ")){
     String test=cur.length()==0?word:cur+" "+word;
     if(f.getStringWidth(clean(test,f))/1000*size>width&&cur.length()>0){out.add(cur.toString());cur=new StringBuilder(word);}else cur=new StringBuilder(test);
    }
    out.add(cur.toString());
   }
   return out;
  }
 }

 /* ---------------------------------------------------------------- formatage */
 private static String money(BigDecimal v){
  NumberFormat n=NumberFormat.getNumberInstance(FR);n.setMinimumFractionDigits(2);n.setMaximumFractionDigits(2);
  return n.format(v==null?BigDecimal.ZERO:v).replace(' ',' ').replace(' ',' ')+" MAD";
 }
 private static String stamp(LocalDateTime t){return t==null?"-":STAMP.format(t.atZone(ZoneOffset.UTC).withZoneSameInstant(ZoneId.of("Africa/Casablanca")));}
 private static String method(PaymentMethod m){return m==null?"-":m==PaymentMethod.PAY_ON_ARRIVAL||m==PaymentMethod.CASH_ON_ARRIVAL?"paiement à l'arrivée":m==PaymentMethod.CARD?"carte bancaire":"paiement en ligne";}
 /** Champs d’un transfert (trajet, passagers, vol, retour) lus dans les critères. */
 private static Map<String,String> transferFields(String criteria){
  Map<String,String> out=new java.util.HashMap<>();
  try{com.fasterxml.jackson.databind.JsonNode n=new com.fasterxml.jackson.databind.ObjectMapper().readTree(criteria==null?"{}":criteria);
   for(String[] k:new String[][]{{"taxiFrom","from"},{"taxiTo","to"},{"flightNumber","flightNumber"},{"taxiTrip","trip"},{"taxiPassengers","passengers"},{"passengers","passengers"}}){
    String v=n.path(k[0]).asText("").trim();if(!v.isEmpty()&&!out.containsKey(k[1]))out.put(k[1],v);}
   String back=n.path("taxiReturn").asText("").trim();
   if(back.length()>=16)out.put("return",back.substring(8,10)+"/"+back.substring(5,7)+"/"+back.substring(0,4)+" "+back.substring(11,16));
   if(out.containsKey("passengers")&&!out.get("passengers").matches("[0-9]{1,3}"))out.remove("passengers");
  }catch(Exception ignored){}
  return out;
 }
 /** Champs d’une location (lieux, conducteur) lus dans les critères. */
 private static Map<String,String> rentalFields(String criteria){
  Map<String,String> out=new java.util.HashMap<>();
  try{com.fasterxml.jackson.databind.JsonNode n=new com.fasterxml.jackson.databind.ObjectMapper().readTree(criteria==null?"{}":criteria);
   for(String[] k:new String[][]{{"pickup","pickup"},{"pickupLocation","pickup"},{"dropoff","dropoff"},{"dropoffLocation","dropoff"},{"driverName","driverName"},{"driverAge","driverAge"}}){
    String v=n.path(k[0]).asText("").trim();if(!v.isEmpty()&&!out.containsKey(k[1])&&!"30-65".equals(v))out.put(k[1],v);}
  }catch(Exception ignored){}
  return out;
 }
 /** Noms des passagers enregistrés dans les critères d’une ligne de vol. */
 private static List<String> passengerNames(String criteria){
  List<String> out=new ArrayList<>();
  try{com.fasterxml.jackson.databind.JsonNode root=new com.fasterxml.jackson.databind.ObjectMapper().readTree(criteria==null?"{}":criteria);
   com.fasterxml.jackson.databind.JsonNode details=root.path("passengerDetails");
   if(details.isArray()&&details.size()>0){
    Map<String,String> cat=Map.of("ADULT","adulte","CHILD","enfant","INFANT","bébé");
    details.forEach(p->{String name=p.path("name").asText("");if(name.isBlank())return;
     String birth=p.path("birthDate").asText("");
     out.add(name+" ("+cat.getOrDefault(p.path("category").asText("ADULT"),"adulte")+(birth.length()<10?"":", né(e) le "+birth.substring(8,10)+"/"+birth.substring(5,7)+"/"+birth.substring(0,4))+")");});
   }else{com.fasterxml.jackson.databind.JsonNode n=root.path("passengerNames");
    if(n.isArray())n.forEach(x->{if(x.isTextual()&&!x.asText().isBlank())out.add(x.asText());});}
  }catch(Exception ignored){}
  return out;
 }
 private static String plural(Integer n,String word){int v=n==null?1:n;return v+" "+word+(v>1?"s":"");}
 private static String guests(Integer a,Integer c){
  List<String> p=new ArrayList<>();if(a!=null&&a>0)p.add(plural(a,"adulte"));if(c!=null&&c>0)p.add(plural(c,"enfant"));return p.isEmpty()?"-":String.join(", ",p);
 }
 private static String clean(String value,PDFont font){
  StringBuilder s=new StringBuilder();
  value.replace(' ',' ').replace(' ',' ').replace("→","-").replace("—","-").replace("–","-").codePoints().forEach(cp->{
   String ch=new String(Character.toChars(cp));try{font.encode(ch);s.append(ch);}catch(Exception e){s.append('?');}
  });
  return s.toString();
 }
}
